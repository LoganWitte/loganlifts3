import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import type { Prisma } from '@/generated/prisma/client';
import { getNoUserResponse } from '@/lib/accountServer';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;

const LIFT_SELECT = {
    id: true,
    weight: true,
    reps: true,
    oneRepMax: true,
    bodyWeight: true,
    addedWeight: true,
    time: true,
    note: true,
    exercise: {
        select: { id: true, name: true, URLSlug: true, weightCoefficient: true, userId: true, isApproved: true },
    },
} satisfies Prisma.LiftSelect;

// Fetches the user's lifts for every exercise, newest first, a page at a time. Used by '/lifts'.
// Usage: GET '/api/lifts/all?limit=<1-500>', then '/api/lifts/all?beforeTime=<ISO date>&beforeId=<id>' with the last
// lift received, for those older than it. The first also includes the user's best lift for each exercise ('prs').
export async function GET(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const params = new URL(req.url).searchParams;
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
        select: LIFT_SELECT,
    });
    const page = {
        ok: true,
        lifts: rows.slice(0, limit).map((lift) => toMyLift(lift, userId)),
        hasMore: rows.length > limit,
    };
    if (before !== null) return NextResponse.json(page);

    // The first of each exercise is kept ('distinct'): the highest 1RM, or the earliest if tied, matching '/exercises/[exercise]'
    const [prs, total] = await Promise.all([
        prisma.lift.findMany({
            where: { userId },
            distinct: ['exerciseId'],
            orderBy: [{ exerciseId: 'asc' }, { oneRepMax: 'desc' }, { time: 'asc' }],
            select: LIFT_SELECT,
        }),
        prisma.lift.count({ where: { userId } }),
    ]);
    prs.sort((a, b) => a.exercise.name.localeCompare(b.exercise.name, undefined, { sensitivity: 'base' }));

    return NextResponse.json({ ...page, prs: prs.map((lift) => toMyLift(lift, userId)), total });
}

// Only links to exercises whose page is available to the user
function toMyLift(lift: Prisma.LiftGetPayload<{ select: typeof LIFT_SELECT }>, viewerId: string) {
    const { userId, isApproved, URLSlug, ...exercise } = lift.exercise;
    const available = userId === viewerId || (userId === null && isApproved);
    return { ...lift, exercise: { ...exercise, URLSlug: available ? URLSlug : null } };
}
