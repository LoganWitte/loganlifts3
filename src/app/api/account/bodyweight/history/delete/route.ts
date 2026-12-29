import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';

const MAX_IDS = 1000;

// Deletes entries from the user's body weight history. Their current body weight & lifts are not changed.
// - ids: the entries to delete. Any which don't exist, or belong to someone else, are ignored.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const { ids } = await readJsonBody(req);

    if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => typeof id === 'string')) {
        return NextResponse.json({ error: 'Invalid entries provided.' }, { status: 400 });
    }

    await prisma.bodyWeightEntry.deleteMany({ where: { id: { in: ids }, userId: session.user.id } });

    return NextResponse.json({ ok: true });
}
