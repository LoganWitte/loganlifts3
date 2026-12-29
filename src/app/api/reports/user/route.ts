import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import type { ReportedUserDetails, ReportGroup } from '@/lib/models';
import { getNotAdminResponse, toForcedPrivate } from '@/lib/moderationServer';
import { PUBLIC_LIFT_WHERE, isForcedPrivate } from '@/lib/profileServer';

const MAX_REPORTS = 100; // Those loaded with their details. The rest are only counted.
const MAX_HISTORY = 100;

// Admin only. Fetches a user's open reports, grouped by what was reported, & every past decision about them.
// Usage: GET '/api/reports/user?id=<user id>'. Used by '/admin/reports/[id]'.
export async function GET(req: Request) {
    const session = await auth();
    const notAdminResponse = getNotAdminResponse(session);
    if (notAdminResponse !== null) return notAdminResponse;

    const id = new URL(req.url).searchParams.get('id') ?? '';
    const [user, counts, reports, moderations] = await Promise.all([
        prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                email: true,
                image: true,
                bio: true,
                createdAt: true,
                profilePublic: true,
                profilePhotoPublic: true,
                bioPublic: true,
                liftsPublic: true,
                forcedPrivate: true,
                forcedPrivateUntil: true,
            },
        }),
        prisma.report.groupBy({
            by: ['type', 'liftId'],
            where: { reportedUserId: id },
            _count: true,
            _max: { updatedAt: true },
            orderBy: { _count: { id: 'desc' } },
        }),
        prisma.report.findMany({
            where: { reportedUserId: id },
            orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
            take: MAX_REPORTS,
            include: { reporter: { select: { name: true, email: true } } },
        }),
        prisma.moderation.findMany({
            where: { userId: id },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: MAX_HISTORY,
            include: { admin: { select: { name: true } } },
        }),
    ]);
    if (user === null) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const lifts = await prisma.lift.findMany({
        where: { userId: id, id: { in: counts.flatMap(({ liftId }) => (liftId !== null ? [liftId] : [])) } },
        select: { id: true, note: true, notePublic: true, exercise: { select: { name: true } } },
    });
    const visibleLifts = await prisma.lift.findMany({
        where: { id: { in: lifts.map((lift) => lift.id) }, notePublic: true, ...PUBLIC_LIFT_WHERE },
        select: { id: true },
    });

    const isVisible = user.profilePublic && user.name !== null && !isForcedPrivate(user);
    const groups = counts.map(({ type, liftId, _count }): ReportGroup => {
        const lift = lifts.find((lift) => lift.id === liftId);
        const currentContent = { Profile: null, Bio: user.bio, Photo: user.image, Note: lift?.note ?? null }[type];
        const isShared = {
            Profile: true,
            Bio: user.bioPublic,
            Photo: user.profilePhotoPublic,
            Note: user.liftsPublic && visibleLifts.some((visible) => visible.id === liftId),
        }[type];
        return {
            type,
            liftId,
            exerciseName: lift?.exercise.name ?? null,
            currentContent,
            isVisible: isVisible && isShared && (type === 'Profile' || currentContent !== null),
            count: _count,
            reports: reports
                .filter((report) => report.type === type && report.liftId === liftId)
                .map(({ id, content, details, updatedAt, reporter }) => ({
                    id,
                    content,
                    details,
                    createdAt: updatedAt.toISOString(),
                    reporter,
                })),
        };
    });
    const lastReportTimes = counts.map(({ _max }) => _max.updatedAt!.getTime());

    const response: ReportedUserDetails = {
        ok: true,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            bio: user.bio,
            createdAt: user.createdAt.toISOString(),
            isVisible,
            forcedPrivate: toForcedPrivate(user),
        },
        groups,
        reportCount: counts.reduce((sum, { _count }) => sum + _count, 0),
        lastReportAt: lastReportTimes.length > 0 ? new Date(Math.max(...lastReportTimes)).toISOString() : null,
        history: moderations.map((moderation) => ({
            id: moderation.id,
            actions: moderation.actions,
            reason: moderation.reason,
            reportCount: moderation.reportCount,
            reportTypes: moderation.reportTypes,
            oldUsername: moderation.oldUsername,
            oldBio: moderation.oldBio,
            hiddenNotes: moderation.hiddenNotes,
            forcedPrivateUntil: moderation.forcedPrivateUntil?.toISOString() ?? null,
            endedAt: moderation.endedAt?.toISOString() ?? null,
            createdAt: moderation.createdAt.toISOString(),
            adminName: moderation.admin?.name ?? null,
        })),
    };
    return NextResponse.json(response);
}
