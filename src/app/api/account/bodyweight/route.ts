import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';
import { MAX_BODY_WEIGHT } from '@/lib/constants';

// Updates the user's body weight, and / or whether it is auto-updated when logging a lift.
// Used by the 'Update body weight' form in '/account' (both for the weight and the 'Auto-update' checkbox).
// - bodyWeight: number (pounds) > 0 and <= MAX_BODY_WEIGHT to set, or null to clear. Omit to leave unchanged.
// - bodyWeightAutoUpdate: boolean. Omit to leave unchanged.
// A body weight which is set is also added to the user's history. Clearing it keeps the history.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const { bodyWeight, bodyWeightAutoUpdate } = await readJsonBody(req);

    const bodyWeightValid =
        bodyWeight === undefined ||
        bodyWeight === null ||
        (typeof bodyWeight === 'number' &&
            Number.isFinite(bodyWeight) &&
            bodyWeight > 0 &&
            bodyWeight <= MAX_BODY_WEIGHT);

    if (!bodyWeightValid) {
        return NextResponse.json(
            {
                error: 'Invalid body weight provided.',
                details: {
                    bodyWeight: [`Body weight must be empty or a positive number up to ${MAX_BODY_WEIGHT} lbs.`],
                },
            },
            { status: 400 },
        );
    }

    if (bodyWeightAutoUpdate !== undefined && typeof bodyWeightAutoUpdate !== 'boolean') {
        return NextResponse.json({ error: 'Invalid auto-update value provided.' }, { status: 400 });
    }

    if (bodyWeight === undefined && bodyWeightAutoUpdate === undefined) {
        return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    // Rounded to 2 decimal places, matching 'poundsToKgs' / 'kgsToPounds' in lib/formulas.ts
    const roundedBodyWeight = typeof bodyWeight === 'number' ? Math.round(bodyWeight * 100) / 100 : null;
    const now = new Date();

    const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
            ...(bodyWeight !== undefined ? { bodyWeight: roundedBodyWeight } : {}),
            ...(roundedBodyWeight !== null
                ? { bodyWeightEntries: { create: { weight: roundedBodyWeight, time: now } } }
                : {}),
            // Lifts logged before this time can no longer auto-update the body weight (see 'autoUpdateBodyWeight' in lib/liftServer.ts)
            ...(bodyWeight !== undefined ? { bodyWeightUpdatedAt: now } : {}),
            ...(bodyWeightAutoUpdate !== undefined ? { bodyWeightAutoUpdate } : {}),
        },
        select: { bodyWeight: true, bodyWeightAutoUpdate: true },
    });

    return NextResponse.json({
        ok: true,
        bodyWeight: updated.bodyWeight,
        bodyWeightAutoUpdate: updated.bodyWeightAutoUpdate,
    });
}
