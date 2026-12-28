import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { serializeExercise } from '@/lib/exerciseServer';

// Admin only. Fetches exercises for admin moderation (used by '/admin/exercises'), oldest first:
// - Suggested exercises (with the suggesting user's name & email as 'suggestedBy')
// - Rejected exercises (with the owner's name & email as 'suggestedBy')
// - Un-approved global exercises (no owner, so 'suggestedBy' is null)
// Approved exercises are fetched using '/api/exercises/get'.
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    // Set from the database in 'auth.ts', so no extra lookup is needed
    if (!session.user.isAdmin) {
        return NextResponse.json({ error: 'Only admins may view suggested exercises.' }, { status: 403 });
    }

    const exercises = await prisma.exercise.findMany({
        where: {
            OR: [{ isSuggested: true }, { isRejected: true }, { userId: null, isApproved: false }],
        },
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({
        ok: true,
        exercises: exercises.map(({ user: suggestedBy, ...exercise }) => ({
            ...serializeExercise(exercise),
            suggestedBy,
        })),
    });
}
