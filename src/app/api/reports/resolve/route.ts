import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import type { Prisma } from '@/generated/prisma/client';
import { getNoUserResponse } from '@/lib/accountServer';
import type { ReportAction } from '@/lib/models';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

const ACTIONS: ReportAction[] = ['dismiss', 'hideNote', 'removeBio', 'hideProfile'];

// Admin only. Handles a report, then deletes it. Request body: 'ResolveReportRequest'.
// - dismiss: does nothing else
// - hideNote: makes the reported note private (only for 'Note')
// - removeBio: removes the user's bio (only for 'Bio')
// - hideProfile: makes the user's profile private
// Except for 'dismiss', other reports about the same thing are deleted too. Returns the ids of every deleted report.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    // Set from the database in 'auth.ts', so no extra lookup is needed
    if (!session.user.isAdmin) {
        return NextResponse.json({ error: 'Only admins may handle reports.' }, { status: 403 });
    }

    const body = await readJsonBody(req);
    const id = toStringValue(body.id);
    const action = ACTIONS.find((option) => option === body.action);
    if (id === '' || action === undefined) {
        return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    const report = await prisma.report.findUnique({ where: { id } });
    if (report === null) {
        return NextResponse.json({ error: 'This report was already handled. Reload the page.' }, { status: 404 });
    }
    if ((action === 'hideNote' && report.type !== 'Note') || (action === 'removeBio' && report.type !== 'Bio')) {
        return NextResponse.json({ error: "That can't be done for this report." }, { status: 400 });
    }

    const { reportedUserId, type, liftId } = report;
    const sameReports: Prisma.ReportWhereInput =
        action === 'dismiss'
            ? { id }
            : {
                  OR: [
                      { id },
                      { reportedUserId, type, liftId },
                      ...(action === 'hideProfile' ? [{ reportedUserId, type: 'Profile' as const }] : []),
                  ],
              };

    const deletedIds = await prisma.$transaction(async (tx) => {
        // 'updateMany' doesn't throw an error if the lift was deleted
        if (action === 'hideNote') {
            await tx.lift.updateMany({ where: { id: liftId!, userId: reportedUserId }, data: { notePublic: false } });
        } else if (action === 'removeBio') {
            await tx.user.updateMany({ where: { id: reportedUserId }, data: { bio: null } });
        } else if (action === 'hideProfile') {
            await tx.user.updateMany({ where: { id: reportedUserId }, data: { profilePublic: false } });
        }

        const reports = await tx.report.findMany({ where: sameReports, select: { id: true } });
        const ids = reports.map((report) => report.id);
        await tx.report.deleteMany({ where: { id: { in: ids } } });
        return ids;
    });

    return NextResponse.json({ ok: true, deletedIds });
}
