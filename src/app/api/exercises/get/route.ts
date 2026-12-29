import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { serializeExercise } from '@/lib/exerciseServer';

// Fetches all exercises available to the current user, sorted alphabetically by name.
// - Logged out: approved global exercises only.
// - Logged in: approved global exercises, plus all exercises the user owns (including their suggested / rejected ones).
// - Logged in: also 'userData', the user's favorites & notes, by exercise id. Exercises without either are left out.
// Lifts are not included, as this route is used for browsing exercises.
export async function GET() {
    const session = await auth();
    // Otherwise, a signed-in user's own exercises would be missing
    if (session?.unavailable) return getNoUserResponse(session);

    // Set from the database in 'auth.ts', so no extra lookup is needed
    const userId = session?.user?.id ?? null;

    const [exercises, userData] = await Promise.all([
        prisma.exercise.findMany({
            where: userId
                ? { OR: [{ userId: null, isApproved: true }, { userId }] }
                : { userId: null, isApproved: true },
        }),
        userId
            ? prisma.exerciseUserData.findMany({
                  where: { userId, OR: [{ isFavorite: true }, { note: { not: null } }] },
                  select: { exerciseId: true, isFavorite: true, note: true },
              })
            : [],
    ]);

    // Sorted here rather than in the query for case-insensitive alphabetical ordering
    exercises.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

    return NextResponse.json({
        ok: true,
        exercises: exercises.map(serializeExercise),
        userData: Object.fromEntries(userData.map(({ exerciseId, ...data }) => [exerciseId, data])),
    });
}
