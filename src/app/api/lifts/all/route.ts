import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { MY_LIFT_SELECT, toMyLift } from '@/lib/liftServer';
import type { Prisma } from '@/generated/prisma/client';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;
const MAX_RANGE_MS = 32 * 24 * 60 * 60 * 1000; // The longest month, plus a day for time zones & clock changes

// Fetches the user's lifts for every exercise, newest first, a page at a time. Used by '/lifts'.
// Usage: GET '/api/lifts/all?limit=<1-500>', then '/api/lifts/all?beforeTime=<ISO date>&beforeId=<id>' with the last
// lift received, for those older than it. The first also includes the user's best & heaviest lifts for each
// exercise ('prs' & 'heaviest').
// Or '/api/lifts/all?from=<ISO date>&to=<ISO date>' for all of those within a month, used by its calendar.
export async function GET(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const params = new URL(req.url).searchParams;

    // The user's time zone decides when a month starts & ends, so both are sent
    const fromParam = params.get('from');
    if (fromParam !== null) {
        const from = new Date(fromParam);
        const to = new Date(params.get('to') ?? '');
        const range = to.getTime() - from.getTime();
        if (!(range > 0 && range <= MAX_RANGE_MS)) {
            return NextResponse.json({ error: 'Invalid date provided.' }, { status: 400 });
        }

        const lifts = await prisma.lift.findMany({
            where: { userId, time: { gte: from, lt: to } },
            orderBy: [{ time: 'desc' }, { id: 'desc' }],
            select: MY_LIFT_SELECT,
        });
        return NextResponse.json({ ok: true, lifts: lifts.map((lift) => toMyLift(lift, userId)), hasMore: false });
    }

    const limitParam = parseInt(params.get('limit') ?? '');
    const limit = Number.isNaN(limitParam) ? DEFAULT_LIMIT : Math.min(Math.max(limitParam, 1), MAX_LIMIT);

    const beforeTime = params.get('beforeTime');
    const beforeId = params.get('beforeId') ?? '';
    const before = beforeTime === null ? null : new Date(beforeTime);
    if (before !== null && Number.isNaN(before.getTime())) {
        return NextResponse.json({ error: 'Invalid date provided.' }, { status: 400 });
    }

    // One more than the limit, to tell whether there are older lifts
    const rows = await prisma.lift.findMany({
        where: {
            userId,
            ...(before !== null ? { OR: [{ time: { lt: before } }, { time: before, id: { lt: beforeId } }] } : {}),
        },
        orderBy: [{ time: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: MY_LIFT_SELECT,
    });
    const page = {
        ok: true,
        lifts: rows.slice(0, limit).map((lift) => toMyLift(lift, userId)),
        hasMore: rows.length > limit,
    };
    if (before !== null) return NextResponse.json(page);

    // The first of each exercise, machine & cable ratio is kept ('distinct'): the highest 1RM, or the earliest if tied, matching
    // '/exercises/[exercise]'
    const findFirstOfEach = (orderBy: Prisma.LiftOrderByWithRelationInput[]) =>
        prisma.lift.findMany({
            where: { userId },
            distinct: ['exerciseId', 'machineId', 'cableRatio'],
            orderBy: [{ exerciseId: 'asc' }, { machineId: 'asc' }, { cableRatio: 'asc' }, ...orderBy, { time: 'asc' }],
            select: MY_LIFT_SELECT,
        });
    const [prs, heaviest, all] = await Promise.all([
        findFirstOfEach([{ oneRepMax: 'desc' }]),
        findFirstOfEach([{ weight: 'desc' }, { reps: 'desc' }]), // Matches 'isHeavierLift'
        prisma.lift.aggregate({ where: { userId }, _count: true, _min: { time: true } }),
    ]);
    prs.sort((a, b) => a.exercise.name.localeCompare(b.exercise.name, undefined, { sensitivity: 'base' }));

    return NextResponse.json({
        ...page,
        prs: prs.map((lift) => toMyLift(lift, userId)),
        heaviest: heaviest.map((lift) => toMyLift(lift, userId)),
        total: all._count,
        firstTime: all._min.time,
    });
}
