import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { serializeExercise } from '@/lib/exerciseServer';

// Returns everything the site stores about the user ('AccountExport' in models.ts), for them to download.
// Passwords, sign-in tokens & codes are never included. When storing something new about users, add it here too,
// and to the privacy policy ('/privacy').
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
            name: true,
            email: true,
            createdAt: true,
            image: true,
            bio: true,
            bodyWeight: true,
            bodyWeightAutoUpdate: true,
            prefersKgs: true,
            profilePublic: true,
            profilePhotoPublic: true,
            bioPublic: true,
            bodyWeightPublic: true,
            liftsPublic: true,
            accounts: { select: { provider: true } },
            lifts: {
                orderBy: { time: 'desc' },
                select: {
                    time: true,
                    weight: true,
                    reps: true,
                    oneRepMax: true,
                    bodyWeight: true,
                    addedWeight: true,
                    note: true,
                    notePublic: true,
                    cableRatio: true,
                    machine: { select: { name: true } },
                    exercise: { select: { name: true } },
                },
            },
            machines: { orderBy: { name: 'asc' }, select: { name: true } },
            bodyWeightEntries: { orderBy: { time: 'desc' }, select: { weight: true, time: true } },
            exerciseUserData: {
                where: { OR: [{ isFavorite: true }, { note: { not: null } }] },
                select: { isFavorite: true, note: true, exercise: { select: { name: true } } },
            },
            // Reports others sent about the user aren't included, as they're about the reporter too
            reportsSent: {
                orderBy: { createdAt: 'desc' },
                select: { type: true, details: true, createdAt: true },
            },
            moderations: {
                where: { actions: { isEmpty: false } },
                orderBy: { createdAt: 'desc' },
                select: {
                    actions: true,
                    reason: true,
                    oldUsername: true,
                    oldBio: true,
                    hiddenNotes: true,
                    forcedPrivateUntil: true,
                    createdAt: true,
                },
            },
            exercises: {
                select: {
                    name: true,
                    description: true,
                    category: true,
                    bodyParts: true,
                    tags: true,
                    weightCoefficient: true,
                },
            },
        },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    return NextResponse.json({
        ok: true,
        data: {
            exportedAt: new Date(),
            account: {
                username: user.name,
                email: user.email,
                createdAt: user.createdAt,
                profilePhoto: user.image,
                bio: user.bio,
                bodyWeight: user.bodyWeight,
                bodyWeightAutoUpdate: user.bodyWeightAutoUpdate,
                prefersKgs: user.prefersKgs,
                privacy: {
                    profilePublic: user.profilePublic,
                    profilePhotoPublic: user.profilePhotoPublic,
                    bioPublic: user.bioPublic,
                    bodyWeightPublic: user.bodyWeightPublic,
                    liftsPublic: user.liftsPublic,
                },
                linkedSignIns: user.accounts.map(({ provider }) => provider),
            },
            lifts: user.lifts.map(({ exercise, machine, ...lift }) => ({
                exercise: exercise.name,
                machine: machine?.name ?? null,
                ...lift,
            })),
            machines: user.machines.map(({ name }) => name),
            bodyWeights: user.bodyWeightEntries,
            exercises: user.exerciseUserData.map(({ exercise, ...data }) => ({ exercise: exercise.name, ...data })),
            customExercises: user.exercises.map(serializeExercise),
            reports: user.reportsSent,
            moderation: user.moderations,
        },
    });
}
