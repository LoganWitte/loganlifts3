import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNotAdminResponse } from '@/lib/moderationServer';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

// Admin only. Lets a user's profile be public again before the time chosen in '/api/reports/resolve' is over.
// Their own privacy settings weren't changed by it, so it goes back to those. Request body: { userId: string }
export async function POST(req: Request) {
    const session = await auth();
    const notAdminResponse = getNotAdminResponse(session);
    if (notAdminResponse !== null) return notAdminResponse;

    const userId = toStringValue((await readJsonBody(req)).userId);
    const now = new Date();
    const [{ count }] = await prisma.$transaction([
        prisma.user.updateMany({ where: { id: userId }, data: { forcedPrivate: false, forcedPrivateUntil: null } }),
        prisma.moderation.updateMany({
            where: {
                userId,
                actions: { has: 'ForcePrivate' },
                endedAt: null,
                OR: [{ forcedPrivateUntil: null }, { forcedPrivateUntil: { gt: now } }],
            },
            data: { endedAt: now },
        }),
    ]);
    if (count === 0) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
}
