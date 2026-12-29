import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { serializeExercise } from '@/lib/exerciseServer';

const MAX_RANGE_MS = 85 * 24 * 60 * 60 * 1000; // 12 weeks, plus a day for clock changes

// Fetches when each of the user's lifts was done & the muscles it trained, for counting weekly sets on '/lifts'.
// They're counted by the client, as the user's time zone & region decide when a week starts.
// Usage: GET '/api/lifts/muscles?from=<ISO date>&to=<ISO date>', up to 12 weeks apart
export async function GET(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const params = new URL(req.url).searchParams;
    const from = new Date(params.get('from') ?? '');
    const to = new Date(params.get('to') ?? '');
    const range = to.getTime() - from.getTime();
    if (!(range > 0 && range <= MAX_RANGE_MS)) {
        return NextResponse.json({ error: 'Invalid date provided.' }, { status: 400 });
    }

    const lifts = await prisma.lift.findMany({
        where: { userId: session.user.id, time: { gte: from, lt: to } },
        select: { time: true, exercise: { select: { bodyParts: true } } },
    });
    return NextResponse.json({
        ok: true,
        lifts: lifts.map(({ time, exercise }) => ({ time, bodyParts: serializeExercise(exercise).bodyParts })),
    });
}
