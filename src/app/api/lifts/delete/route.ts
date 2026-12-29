import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';
import { MAX_BODY_WEIGHT } from '@/lib/constants';
import { undoBodyWeightUpdate, type PreviousBodyWeight } from '@/lib/liftServer';

// Reads 'previousBodyWeight', as returned by '/api/lifts/create'. Returns null if it's missing or invalid.
function parsePreviousBodyWeight(value: unknown): PreviousBodyWeight | null {
    if (typeof value !== 'object' || value === null) return null;
    const { bodyWeight, bodyWeightUpdatedAt } = value as Record<string, unknown>;

    const weightValid =
        bodyWeight === null || (typeof bodyWeight === 'number' && bodyWeight > 0 && bodyWeight <= MAX_BODY_WEIGHT);
    if (!weightValid) return null;
    if (bodyWeightUpdatedAt === null) return { bodyWeight, bodyWeightUpdatedAt };
    if (typeof bodyWeightUpdatedAt !== 'string') return null;

    const date = new Date(bodyWeightUpdatedAt);
    return Number.isNaN(date.getTime()) ? null : { bodyWeight, bodyWeightUpdatedAt: date };
}

// Deletes one of the user's lifts.
// - 'isUndo' (optional) is true when undoing a lift which was just logged. If logging it updated the user's account body
//   weight, it's changed back to 'previousBodyWeight'. Otherwise, the account body weight isn't changed.
// The lift's body weight is also removed from the user's body weight history, as that's read from their lifts.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const { id, isUndo, previousBodyWeight } = await readJsonBody(req);

    if (typeof id !== 'string' || id.length === 0) {
        return NextResponse.json({ error: 'Invalid lift id provided.' }, { status: 400 });
    }

    // Set from the database in 'auth.ts', so no extra lookup is needed
    const userId = session.user.id;

    // Only deletes the lift if the user owns it. 404 for other users' lifts, to avoid revealing their existence.
    const lift = await prisma.lift.findFirst({ where: { id, userId }, select: { time: true } });
    const result = await prisma.lift.deleteMany({
        where: { id, userId },
    });

    if (lift === null || result.count === 0) {
        return NextResponse.json({ error: 'Lift not found.' }, { status: 404 });
    }

    const bodyWeightRestored =
        isUndo === true && (await undoBodyWeightUpdate(userId, lift.time, parsePreviousBodyWeight(previousBodyWeight)));

    return NextResponse.json({ ok: true, bodyWeightRestored });
}
