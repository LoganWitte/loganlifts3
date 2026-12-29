import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import type { Prisma } from '@/generated/prisma/client';
import { MAX_FORCED_PRIVATE_HOURS } from '@/lib/constants';
import type { ModerationAction } from '@/lib/models';
import { getNotAdminResponse } from '@/lib/moderationServer';
import { deleteProfilePhoto } from '@/lib/profilePhotoServer';
import { checkReportDetails, normalizeReportDetails } from '@/lib/reportChecks';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

// Returns an unused username, e.g. "user-48210375". The user can change it on '/account'.
async function getResetUsername(): Promise<string> {
    let name: string;
    do {
        name = `user-${crypto.randomInt(10 ** 7, 10 ** 8)}`;
    } while ((await prisma.user.findUnique({ where: { name }, select: { id: true } })) !== null);
    return name;
}

// Admin only. Takes action against a user & closes the reports about them, or dismisses the reports if there are no actions.
// Request body: 'ResolveReportsRequest'. The decision is kept in the user's history ('Moderation').
// Only closes reports up to 'reportsUntil', so any sent since the admin loaded the page aren't missed. Users without reports
// can have action taken against them too.
export async function POST(req: Request) {
    const session = await auth();
    const notAdminResponse = getNotAdminResponse(session);
    if (notAdminResponse !== null) return notAdminResponse;

    const body = await readJsonBody(req);
    const userId = toStringValue(body.userId);
    const { forcePrivateHours } = body;
    const noteIds: string[] = Array.isArray(body.hideNotes)
        ? body.hideNotes.filter((id: unknown) => typeof id === 'string')
        : [];

    const reasonCheck = checkReportDetails(toStringValue(body.reason));
    if (!reasonCheck.status) {
        return NextResponse.json({ error: 'The reason is too long.' }, { status: 400 });
    }
    const reason = normalizeReportDetails(toStringValue(body.reason)) || null;

    const reportsUntil = new Date(toStringValue(body.reportsUntil));
    const reportsWhere: Prisma.ReportWhereInput | null = Number.isNaN(reportsUntil.getTime())
        ? null
        : { reportedUserId: userId, updatedAt: { lte: reportsUntil } };

    if (
        forcePrivateHours !== undefined &&
        forcePrivateHours !== null &&
        !(
            typeof forcePrivateHours === 'number' &&
            forcePrivateHours > 0 &&
            forcePrivateHours <= MAX_FORCED_PRIVATE_HOURS
        )
    ) {
        return NextResponse.json(
            { error: `Choose a time of up to ${MAX_FORCED_PRIVATE_HOURS / 24} days, or permanently.` },
            { status: 400 },
        );
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, bio: true, image: true },
    });
    if (user === null) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const now = new Date();
    const actions: ModerationAction[] = [];
    const changes: Prisma.UserUpdateInput = {};
    if (body.removePhoto === true && user.image !== null) {
        actions.push('RemovePhoto');
        changes.image = null;
    }
    if (body.removeBio === true && user.bio !== null) {
        actions.push('RemoveBio');
        changes.bio = null;
    }
    if (body.resetUsername === true && user.name !== null) {
        actions.push('ResetUsername');
        changes.name = await getResetUsername();
    }
    const notes = await prisma.lift.findMany({
        where: { id: { in: noteIds }, userId, notePublic: true, note: { not: null } },
        select: { id: true, note: true },
    });
    if (notes.length > 0) actions.push('HideNotes');
    let forcedPrivateUntil: Date | null = null;
    if (forcePrivateHours !== undefined) {
        actions.push('ForcePrivate');
        if (forcePrivateHours !== null) {
            forcedPrivateUntil = new Date(now.getTime() + forcePrivateHours * 60 * 60 * 1000);
        }
        changes.forcedPrivate = true;
        changes.forcedPrivateUntil = forcedPrivateUntil;
    }

    // The user removed it themselves since the page loaded, so this shouldn't become a dismissal
    const wantedAction =
        body.removePhoto === true || body.removeBio === true || body.resetUsername === true || noteIds.length > 0;
    if (wantedAction && actions.length === 0) {
        return NextResponse.json({ error: 'This was already removed. Reload the page.' }, { status: 409 });
    }

    const closed = await prisma.$transaction(async (tx) => {
        const reports =
            reportsWhere !== null
                ? await tx.report.groupBy({ by: ['type'], where: reportsWhere, orderBy: { type: 'asc' } })
                : [];
        // Only counts those this request deletes, if two admins do this at once
        const count = reportsWhere !== null ? (await tx.report.deleteMany({ where: reportsWhere })).count : 0;
        if (actions.length === 0 && count === 0) return null;

        if (actions.includes('HideNotes')) {
            await tx.lift.updateMany({
                where: { id: { in: notes.map(({ id }) => id) }, userId },
                data: { notePublic: false },
            });
        }
        if (Object.keys(changes).length > 0) await tx.user.update({ where: { id: userId }, data: changes });
        if (actions.includes('ForcePrivate')) {
            // Replaces an earlier one which hasn't ended
            await tx.moderation.updateMany({
                where: {
                    userId,
                    actions: { has: 'ForcePrivate' },
                    endedAt: null,
                    OR: [{ forcedPrivateUntil: null }, { forcedPrivateUntil: { gt: now } }],
                },
                data: { endedAt: now },
            });
        }
        await tx.moderation.create({
            data: {
                userId,
                adminId: session!.user!.id,
                actions,
                reason: actions.length > 0 ? reason : null, // The user isn't told about dismissed reports
                reportCount: count,
                reportTypes: reports.map(({ type }) => type),
                oldUsername: actions.includes('ResetUsername') ? user.name : null,
                oldBio: actions.includes('RemoveBio') ? user.bio : null,
                hiddenNotes: notes.map(({ note }) => note!),
                forcedPrivateUntil,
            },
        });
        return count;
    });
    if (closed === null) {
        return NextResponse.json({ error: 'These reports were already handled. Reload the page.' }, { status: 409 });
    }

    if (actions.includes('RemovePhoto')) {
        await deleteProfilePhoto(user.image!).catch((error) => {
            // The user no longer has it, so this is logged for the photo to be removed manually
            console.error('Reported photo deletion error:', user.image, error);
        });
    }

    return NextResponse.json({ ok: true, actions, closed });
}
