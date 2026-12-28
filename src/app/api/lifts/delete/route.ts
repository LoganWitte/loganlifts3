import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';

// Deletes one of the user's lifts. The user's account body weight is not changed.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const { id } = await readJsonBody(req);

    if (typeof id !== 'string' || id.length === 0) {
        return NextResponse.json({ error: 'Invalid lift id provided.' }, { status: 400 });
    }

    // Set from the database in 'auth.ts', so no extra lookup is needed
    const userId = session.user.id;

    // Only deletes the lift if the user owns it. 404 for other users' lifts, to avoid revealing their existence.
    const result = await prisma.lift.deleteMany({
        where: { id, userId },
    });

    if (result.count === 0) {
        return NextResponse.json({ error: 'Lift not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
}
