// Server-only helpers shared by the '/api/lifts/*' routes (and '/api/exercises/update', for recalculating lifts).
// Uses Prisma, so this must never be imported into client components (use 'lib/liftChecks.ts' there instead).

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { poundsToKgs } from '@/lib/formulas';
import {
    calculateLiftWeight,
    calculateLiftOneRepMax,
    checkCalculatedWeight,
    usesCableRatio,
    usesMachine,
} from '@/lib/liftChecks';
import type { Category } from '@/lib/models';

// Returns the exercise if the user may log lifts to it (approved global exercises, or exercises the user owns), otherwise null.
// 'isRestore' also allows global exercises which were un-approved, as users can still delete lifts they logged before that.
export async function getLoggableExercise(exerciseId: string, userId: string, isRestore = false) {
    return prisma.exercise.findFirst({
        where: {
            id: exerciseId,
            OR: [{ userId: null, ...(isRestore ? {} : { isApproved: true }) }, { userId }],
        },
        select: { id: true, weightCoefficient: true, category: true },
    });
}

// The machine & ratio to save with a lift. Each is undefined if it should be left unchanged, or isn't used by the exercise.
// Machines which don't exist (e.g. deleted on another device) are saved as null, as they're displayed as "No machine".
export async function getLiftMachineData(
    userId: string,
    category: Category,
    machineId: unknown,
    cableRatio: number | null | undefined,
): Promise<{ machineId?: string | null; cableRatio?: number | null }> {
    let savedId: string | null | undefined;
    if (usesMachine(category) && machineId !== undefined) {
        const machine =
            typeof machineId === 'string'
                ? await prisma.machine.findFirst({ where: { id: machineId, userId }, select: { id: true } })
                : null;
        savedId = machine?.id ?? null;
    }
    return { machineId: savedId, cableRatio: usesCableRatio(category) ? cableRatio : undefined };
}

// Updates the user's account body weight from a lift, if:
// - the user has 'bodyWeightAutoUpdate' on,
// - a body weight was entered for the lift (leaving it empty never clears the account's body weight), and
// - the lift happened at or after the user's body weight was last set (from '/account' or another lift).
// 'bodyWeightUpdatedAt' is set to the lift's time, so older (backdated) lifts can't overwrite it later.
// This is set even if the body weight is the same, as the lift confirms it was still correct then.
// Returns whether the body weight changed, compared as displayed (retyping it in kg can differ by 0.01 lbs).
export async function autoUpdateBodyWeight(
    user: { id: string; bodyWeight: number | null; bodyWeightAutoUpdate: boolean; bodyWeightUpdatedAt: Date | null },
    liftBodyWeight: number | null,
    liftTime: Date,
): Promise<boolean> {
    if (!user.bodyWeightAutoUpdate || liftBodyWeight === null) return false;
    if (user.bodyWeightUpdatedAt !== null && liftTime < user.bodyWeightUpdatedAt) return false;

    await prisma.user.update({
        where: { id: user.id },
        data: { bodyWeight: liftBodyWeight, bodyWeightUpdatedAt: liftTime },
    });
    return user.bodyWeight === null || poundsToKgs(liftBodyWeight) !== poundsToKgs(user.bodyWeight);
}

// The user's account body weight before a lift updated it, so undoing the lift can change it back
export type PreviousBodyWeight = { bodyWeight: number | null; bodyWeightUpdatedAt: Date | null };

// Changes the user's account body weight back after undoing a lift, if it was last updated by that lift.
// 'previous' is null if it isn't known, in which case the most recent body weight left in their history is used.
// Call this after the lift is deleted. Returns whether the body weight is now different.
export async function undoBodyWeightUpdate(
    userId: string,
    liftTime: Date,
    previous: PreviousBodyWeight | null,
): Promise<boolean> {
    let restored = previous;
    if (restored === null) {
        const [entry, lift] = await Promise.all([
            prisma.bodyWeightEntry.findFirst({ where: { userId }, orderBy: { time: 'desc' } }),
            prisma.lift.findFirst({
                where: { userId, bodyWeight: { not: null } },
                orderBy: { time: 'desc' },
                select: { bodyWeight: true, time: true },
            }),
        ]);
        if (lift !== null && (entry === null || lift.time > entry.time)) {
            restored = { bodyWeight: lift.bodyWeight, bodyWeightUpdatedAt: lift.time };
        } else if (entry !== null) {
            restored = { bodyWeight: entry.weight, bodyWeightUpdatedAt: entry.time };
        } else {
            return false;
        }
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { bodyWeight: true } });

    // Only if nothing else has changed it since
    const { count } = await prisma.user.updateMany({
        where: { id: userId, bodyWeightUpdatedAt: liftTime },
        data: restored,
    });
    return count > 0 && user?.bodyWeight !== restored.bodyWeight;
}

// Recalculates 'weight' & 'oneRepMax' for every user's lifts of an exercise, after its 'weightCoefficient' changes.
// Only called for changes between non-traditional values (e.g. 0.65 -> 0.7, or 0 -> 1). Changes between traditional
// (null) and non-traditional are rejected by '/api/exercises/update' while the exercise has lifts.
// Uses only each lift's recorded body weight / added weight, never the owner's account body weight.
// Lifts can only have no body weight if they were logged before it was always saved.
// Lifts whose weight can't be recalculated this way (or would become invalid) are left unchanged.
export async function recalculateExerciseLifts(
    tx: Prisma.TransactionClient,
    exerciseId: string,
    weightCoefficient: number | null,
): Promise<number> {
    if (weightCoefficient === null) return 0;

    const lifts = await tx.lift.findMany({
        where: { exerciseId },
        select: { id: true, reps: true, weight: true, bodyWeight: true, addedWeight: true },
    });

    const updates = lifts.flatMap((lift) => {
        const weight = calculateLiftWeight(weightCoefficient, lift);
        if (!checkCalculatedWeight(weight, weightCoefficient).status || weight === lift.weight) return [];
        return [{ id: lift.id, weight: weight!, oneRepMax: calculateLiftOneRepMax(weight!, lift.reps) }];
    });
    if (updates.length === 0) return 0;

    // Updated in one query, as one per lift could take longer than the transaction is allowed to (5 seconds)
    return tx.$executeRaw`
        UPDATE "Lift" AS lift
        SET "weight" = updated."weight", "oneRepMax" = updated."oneRepMax", "updatedAt" = ${new Date()}
        FROM unnest(
            ${updates.map(({ id }) => id)}::text[],
            ${updates.map(({ weight }) => weight)}::float8[],
            ${updates.map(({ oneRepMax }) => oneRepMax)}::float8[]
        ) AS updated("id", "weight", "oneRepMax")
        WHERE lift."id" = updated."id"
    `;
}

// Everything shown about a lift outside of its exercise's page ('MyLift')
export const MY_LIFT_SELECT = {
    id: true,
    weight: true,
    reps: true,
    oneRepMax: true,
    bodyWeight: true,
    addedWeight: true,
    time: true,
    note: true,
    notePublic: true,
    machineId: true,
    cableRatio: true,
    exercise: {
        select: {
            id: true,
            name: true,
            URLSlug: true,
            weightCoefficient: true,
            category: true,
            userId: true,
            isApproved: true,
        },
    },
} satisfies Prisma.LiftSelect;

// Only links to exercises whose page is available to the user
export function toMyLift(lift: Prisma.LiftGetPayload<{ select: typeof MY_LIFT_SELECT }>, viewerId: string) {
    const { userId, isApproved, URLSlug, ...exercise } = lift.exercise;
    const available = userId === viewerId || (userId === null && isApproved);
    return { ...lift, exercise: { ...exercise, URLSlug: available ? URLSlug : null } };
}
