import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

// Deletes one of the user's machines. Lifts which used it are kept, without a machine. Request body: { id: string }
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const id = toStringValue((await readJsonBody(req)).id);
    const { count } = await prisma.machine.deleteMany({ where: { id, userId: session.user.id } });
    if (count === 0) {
        return NextResponse.json({ error: 'Machine not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
}
