import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { MY_LIFT_SELECT, toMyLift } from '@/lib/liftServer';

const MAX_EXERCISES = 5;

// Fetches the last lift for each of the exercises the user logged most recently, newest first. Used by the home page.
// Usage: GET '/api/lifts/recent'
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    // Only exercises whose page is available, as they're displayed as links to it
    const recent = await prisma.lift.groupBy({
        by: ['exerciseId'],
        where: { userId, exercise: { OR: [{ userId }, { userId: null, isApproved: true }] } },
        _max: { time: true },
        orderBy: { _max: { time: 'desc' } },
        take: MAX_EXERCISES,
    });
    if (recent.length === 0) return NextResponse.json({ ok: true, lifts: [] });

    const lifts = await prisma.lift.findMany({
        where: { userId, OR: recent.map(({ exerciseId, _max }) => ({ exerciseId, time: _max.time! })) },
        orderBy: [{ time: 'desc' }, { id: 'desc' }],
        select: MY_LIFT_SELECT,
    });

    // Several lifts for an exercise can have the same time, in which case only the first is kept
    const lastLifts = lifts.filter(
        (lift, i) => lifts.findIndex((other) => other.exercise.id === lift.exercise.id) === i,
    );
    return NextResponse.json({ ok: true, lifts: lastLifts.map((lift) => toMyLift(lift, userId)) });
}
