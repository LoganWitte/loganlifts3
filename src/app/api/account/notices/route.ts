import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';
import type { AccountNotice } from '@/lib/models';
import { isForcePrivateActive } from '@/lib/moderationServer';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

// Fetches what admins did to the user's account, newest first, until the user closes each notice. Used by '/account'.
// Their profile being made private is always included until it ends. Who reported them & which admin it was aren't.
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const moderations = await prisma.moderation.findMany({
        where: {
            userId: session.user.id,
            actions: { isEmpty: false },
            OR: [
                { acknowledgedAt: null },
                {
                    actions: { has: 'ForcePrivate' },
                    endedAt: null,
                    OR: [{ forcedPrivateUntil: null }, { forcedPrivateUntil: { gt: new Date() } }],
                },
            ],
        },
        orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
        ok: true,
        notices: moderations.map((moderation): AccountNotice => ({
            id: moderation.id,
            actions: moderation.actions,
            reason: moderation.reason,
            createdAt: moderation.createdAt.toISOString(),
            forcedPrivateUntil: moderation.forcedPrivateUntil?.toISOString() ?? null,
            isActive: isForcePrivateActive(moderation),
        })),
    });
}

// Closes a notice, so it isn't displayed again. Request body: { id: string }
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const id = toStringValue((await readJsonBody(req)).id);
    await prisma.moderation.updateMany({
        where: { id, userId: session.user.id, acknowledgedAt: null },
        data: { acknowledgedAt: new Date() },
    });
    return NextResponse.json({ ok: true });
}
