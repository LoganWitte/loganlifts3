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
import { getLoggableExercise, autoUpdateBodyWeight } from '@/lib/liftServer';
import type { LiftFields } from '@/lib/models';

// Logs a lift for the user.
// - 'weight' & 'oneRepMax' are calculated server-side from the exercise's 'weightCoefficient' (see lib/liftChecks.ts).
// - 'previousBest' is the user's highest 1RM for the exercise before this lift (null if it's their first), to tell if it's a PR.
// - Also updates the user's account body weight if they have 'bodyWeightAutoUpdate' on (see 'autoUpdateBodyWeight').
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const body = await readJsonBody(req);
    const { exerciseId } = body;

    if (typeof exerciseId !== 'string' || exerciseId.length === 0) {
        return NextResponse.json({ error: 'Invalid exercise id provided.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, bodyWeight: true, bodyWeightAutoUpdate: true, bodyWeightUpdatedAt: true },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const exercise = await getLoggableExercise(exerciseId, user.id);

    if (!exercise) {
        return NextResponse.json({ error: 'Exercise not found.' }, { status: 404 });
    }

    const fieldsCheck = checkLiftFields(body, exercise.weightCoefficient);

    if (!fieldsCheck.status) {
        return NextResponse.json({ error: 'Invalid lift provided.', details: fieldsCheck.errors }, { status: 400 });
    }

    const fields = normalizeLiftFields(body as LiftFields, exercise.weightCoefficient);

    const bodyWeight = getLiftBodyWeight(exercise.weightCoefficient, fields.bodyWeight, user.bodyWeight);
    const weight = calculateLiftWeight(exercise.weightCoefficient, { ...fields, bodyWeight });
    const weightCheck = checkCalculatedWeight(weight, exercise.weightCoefficient);

    if (!weightCheck.status) {
        return NextResponse.json({ error: 'Invalid lift provided.', details: weightCheck.errors }, { status: 400 });
    }

    const previous = await prisma.lift.aggregate({
        where: { userId: user.id, exerciseId: exercise.id },
        _max: { oneRepMax: true },
    });

    const lift = await prisma.lift.create({
        data: {
            userId: user.id,
            exerciseId: exercise.id,
            weight: weight!,
            reps: fields.reps,
            oneRepMax: calculateLiftOneRepMax(weight!, fields.reps),
            bodyWeight,
            addedWeight: fields.addedWeight,
            time: fields.time,
            note: fields.note,
            notePublic: fields.notePublic,
        },
    });

    const bodyWeightUpdated = await autoUpdateBodyWeight(user, fields.bodyWeight, fields.time);

    return NextResponse.json({ ok: true, lift, previousBest: previous._max.oneRepMax, bodyWeightUpdated });
}
