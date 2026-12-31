import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse, isUniqueError } from '@/lib/accountServer';
import {
    checkLiftFields,
    normalizeLiftFields,
    getLiftBodyWeight,
    calculateLiftWeight,
    checkCalculatedWeight,
    calculateLiftOneRepMax,
    usesCableRatio,
    usesMachine,
} from '@/lib/liftChecks';
import { getLoggableExercise, getLiftMachineData, autoUpdateBodyWeight } from '@/lib/liftServer';
import type { LiftFields } from '@/lib/models';
import type { Prisma } from '@/generated/prisma/client';

const LIFT_ID = /^[a-zA-Z0-9-]{20,40}$/;

// Logs a lift for the user.
// - 'weight' & 'oneRepMax' are calculated server-side from the exercise's 'weightCoefficient' (see lib/liftChecks.ts).
// - 'previousBest' is the user's highest 1RM for the exercise before this lift, to tell if it's a PR. Only with the same machine
//   & ratio, if the exercise uses them. null if it's their first, & 'isFirstLift' is whether that's with any machine.
// - 'previousHeaviest' is like 'previousBest', but for the weight lifted, regardless of reps.
// - 'id' (optional) is chosen by the client, so sending the same lift again (e.g. the response was lost, as the user has weak
//   signal) returns the one already saved instead of logging it twice.
// - 'isRestore' (optional) is true when undoing a lift's deletion, which doesn't affect the account body weight.
// - 'previousBodyWeight' is the account body weight before this lift, to send to '/api/lifts/delete' if it's undone. null if
//   it isn't known.
// - Also updates the user's account body weight if they have 'bodyWeightAutoUpdate' on (see 'autoUpdateBodyWeight').
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const body = await readJsonBody(req);
    const { exerciseId, id, isRestore } = body;

    if (typeof exerciseId !== 'string' || exerciseId.length === 0) {
        return NextResponse.json({ error: 'Invalid exercise id provided.' }, { status: 400 });
    }
    if (id !== undefined && (typeof id !== 'string' || !LIFT_ID.test(id))) {
        return NextResponse.json({ error: 'Invalid lift id provided.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, bodyWeight: true, bodyWeightAutoUpdate: true, bodyWeightUpdatedAt: true },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const exercise = await getLoggableExercise(exerciseId, user.id, isRestore === true);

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

    const machineData = await getLiftMachineData(user.id, exercise.category, body.machineId, fields.cableRatio);

    const others: Prisma.LiftWhereInput = {
        userId: user.id,
        exerciseId: exercise.id,
        ...(id !== undefined ? { id: { not: id } } : {}),
    };
    const previous = await prisma.lift.aggregate({
        where: {
            ...others,
            // The same weight feels different on each machine & ratio, so they aren't compared
            ...(usesMachine(exercise.category) ? { machineId: machineData.machineId ?? null } : {}),
            ...(usesCableRatio(exercise.category) ? { cableRatio: machineData.cableRatio ?? null } : {}),
        },
        _max: { oneRepMax: true, weight: true },
    });
    const isFirstLift =
        previous._max.oneRepMax === null &&
        (await prisma.lift.findFirst({ where: others, select: { id: true } })) === null;

    let alreadySaved = false;
    const lift = await prisma.lift
        .create({
            data: {
                id,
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
                ...machineData,
            },
        })
        .catch((error) => {
            if (id === undefined || !isUniqueError(error)) throw error;
            alreadySaved = true;
            return prisma.lift.findFirst({ where: { id, userId: user.id } });
        });

    if (!lift) {
        return NextResponse.json({ error: 'Invalid lift id provided.' }, { status: 409 });
    }

    // Also done for lifts which were already saved, in case that was interrupted before reaching this
    const bodyWeightUpdated = isRestore !== true && (await autoUpdateBodyWeight(user, fields.bodyWeight, lift.time));

    return NextResponse.json({
        ok: true,
        lift,
        previousBest: previous._max.oneRepMax,
        previousHeaviest: previous._max.weight,
        isFirstLift,
        bodyWeightUpdated,
        // If it was already saved, the account body weight may have been updated then
        previousBodyWeight: alreadySaved
            ? null
            : { bodyWeight: user.bodyWeight, bodyWeightUpdatedAt: user.bodyWeightUpdatedAt },
    });
}
