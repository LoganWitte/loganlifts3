import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';
import {
    checkLiftFields,
    normalizeLiftFields,
    getLiftBodyWeight,
    calculateLiftWeight,
    checkCalculatedWeight,
    calculateLiftOneRepMax,
} from '@/lib/liftChecks';
import { getLiftMachineData, autoUpdateBodyWeight } from '@/lib/liftServer';
import type { LiftFields } from '@/lib/models';

// Updates one of the user's lifts. The request contains the complete editable lift, overwriting all editable fields.
// - A lift's exercise cannot be changed.
// - 'weight' & 'oneRepMax' are recalculated server-side, using the exercise's current 'weightCoefficient'.
// - Also updates the user's account body weight if they have 'bodyWeightAutoUpdate' on (see 'autoUpdateBodyWeight').
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const body = await readJsonBody(req);
    const { id } = body;

    if (typeof id !== 'string' || id.length === 0) {
        return NextResponse.json({ error: 'Invalid lift id provided.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, bodyWeight: true, bodyWeightAutoUpdate: true, bodyWeightUpdatedAt: true },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const existing = await prisma.lift.findUnique({
        where: { id },
        select: { id: true, userId: true, exercise: { select: { weightCoefficient: true, category: true } } },
    });

    // 404 for other users' lifts, to avoid revealing their existence
    if (!existing || existing.userId !== user.id) {
        return NextResponse.json({ error: 'Lift not found.' }, { status: 404 });
    }

    const weightCoefficient = existing.exercise.weightCoefficient;
    const fieldsCheck = checkLiftFields(body, weightCoefficient);

    if (!fieldsCheck.status) {
        return NextResponse.json({ error: 'Invalid lift provided.', details: fieldsCheck.errors }, { status: 400 });
    }

    const fields = normalizeLiftFields(body as LiftFields, weightCoefficient);

    const bodyWeight = getLiftBodyWeight(weightCoefficient, fields.bodyWeight, user.bodyWeight);
    const weight = calculateLiftWeight(weightCoefficient, { ...fields, bodyWeight });
    const weightCheck = checkCalculatedWeight(weight, weightCoefficient);

    if (!weightCheck.status) {
        return NextResponse.json({ error: 'Invalid lift provided.', details: weightCheck.errors }, { status: 400 });
    }

    const machineData = await getLiftMachineData(
        user.id,
        existing.exercise.category,
        body.machineId,
        fields.cableRatio,
    );

    const lift = await prisma.lift.update({
        where: { id: existing.id },
        data: {
            weight: weight!,
            reps: fields.reps,
            oneRepMax: calculateLiftOneRepMax(weight!, fields.reps),
            bodyWeight,
            addedWeight: fields.addedWeight,
            time: fields.time,
            note: fields.note,
            notePublic: fields.notePublic,
            ...machineData,
        },
    });

    const bodyWeightUpdated = await autoUpdateBodyWeight(user, fields.bodyWeight, fields.time);

    return NextResponse.json({ ok: true, lift, bodyWeightUpdated });
}
