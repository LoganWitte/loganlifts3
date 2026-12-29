import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import type { AdminReport } from '@/lib/models';

const MAX_REPORTS = 100;

// Admin only. Fetches reports which haven't been handled (used by '/admin/reports'), oldest first. 'total' includes any
// past the limit, which are returned once the earlier ones are handled.
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    // Set from the database in 'auth.ts', so no extra lookup is needed
    if (!session.user.isAdmin) {
        return NextResponse.json({ error: 'Only admins may view reports.' }, { status: 403 });
    }

    const [reports, total] = await Promise.all([
        prisma.report.findMany({
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            take: MAX_REPORTS,
            include: {
                reporter: { select: { id: true, name: true, email: true } },
                reportedUser: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        bio: true,
                        profilePublic: true,
                        bioPublic: true,
                        liftsPublic: true,
                    },
                },
            },
        }),
        prisma.report.count(),
    ]);

    const liftIds = reports.flatMap(({ liftId }) => (liftId !== null ? [liftId] : []));
    const lifts = await prisma.lift.findMany({
        where: { id: { in: liftIds } },
        select: { id: true, userId: true, note: true, notePublic: true, exercise: { select: { name: true } } },
    });

    return NextResponse.json({
        ok: true,
        total,
        reports: reports.map(
            ({ id, type, details, createdAt, content, liftId, reporter, reportedUser }): AdminReport => {
                const { bio, profilePublic, bioPublic, liftsPublic, ...user } = reportedUser;
                const lift = lifts.find((lift) => lift.id === liftId && lift.userId === user.id);
                const currentContent = type === 'Bio' ? bio : (lift?.note ?? null);
                const isVisible =
                    profilePublic &&
                    (type === 'Profile' ||
                        (currentContent !== null &&
                            (type === 'Bio' ? bioPublic : liftsPublic && lift?.notePublic === true)));
                return {
                    id,
                    type,
                    details,
                    createdAt: createdAt.toISOString(),
                    content,
                    currentContent,
                    isVisible,
                    exerciseName: lift?.exercise.name ?? null,
                    reporter,
                    reportedUser: user,
                };
            },
        ),
    });
}
