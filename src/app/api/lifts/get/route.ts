import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';

// Fetches all of the user's lifts for a given exercise, oldest first.
// Usage: GET '/api/lifts/get?exerciseId=<id>'
// Lifts are returned even if the exercise is no longer visible to the user (e.g. an un-approved global exercise).
export async function GET(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const exerciseId = new URL(req.url).searchParams.get('exerciseId');

    if (exerciseId === null || exerciseId.length === 0) {
        return NextResponse.json({ error: 'Invalid exercise id provided.' }, { status: 400 });
    }

    // Set from the database in 'auth.ts', so no extra lookup is needed
    const userId = session.user.id;

    const lifts = await prisma.lift.findMany({
        where: { userId, exerciseId },
        orderBy: { time: 'asc' },
    });

    return NextResponse.json({ ok: true, lifts });
}
