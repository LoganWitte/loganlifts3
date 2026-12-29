import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { isOptionalBoolean } from '@/lib/exerciseServer';
import { getLoggableExercise } from '@/lib/liftServer';
import { checkNote, normalizeNote } from '@/lib/noteChecks';
import { readJsonBody } from '@/lib/requestBody';

// Favorites an exercise, and / or updates the user's note about it. Both are private to the user.
// - exerciseId: an exercise available to the user.
// - isFavorite: boolean. Omit to leave unchanged.
// - note: string, or null / empty to remove it. Omit to leave unchanged.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const { exerciseId, isFavorite, note } = await readJsonBody(req);

    if (typeof exerciseId !== 'string' || exerciseId.length === 0) {
        return NextResponse.json({ error: 'Invalid exercise id provided.' }, { status: 400 });
    }
    if (!isOptionalBoolean(isFavorite)) {
        return NextResponse.json({ error: 'Invalid favorite value provided.' }, { status: 400 });
    }
    if (note !== undefined && note !== null && typeof note !== 'string') {
        return NextResponse.json({ error: 'Invalid note provided.' }, { status: 400 });
    }
    if (isFavorite === undefined && note === undefined) {
        return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
    }

    const noteCheck = checkNote(note ?? '');
    if (!noteCheck.status) {
        return NextResponse.json(
            { error: 'Invalid note provided.', details: { note: noteCheck.errors } },
            { status: 400 },
        );
    }

    if ((await getLoggableExercise(exerciseId, userId)) === null) {
        return NextResponse.json({ error: 'Exercise not found.' }, { status: 404 });
    }

    const changes = {
        ...(isFavorite !== undefined ? { isFavorite } : {}),
        ...(note !== undefined ? { note: normalizeNote(note ?? '') || null } : {}),
    };
    const userData = await prisma.exerciseUserData.upsert({
        where: { userId_exerciseId: { userId, exerciseId } },
        create: { userId, exerciseId, ...changes },
        update: changes,
        select: { isFavorite: true, note: true },
    });

    return NextResponse.json({ ok: true, userData });
}
