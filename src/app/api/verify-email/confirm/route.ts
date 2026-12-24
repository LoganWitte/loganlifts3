import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    const { token } = await req.json();

    // Prisma ignores undefined filters, so a missing token would match any user with a pending verification
    if (typeof token !== 'string' || token.length === 0) {
        return NextResponse.json({ error: 'Error: Invalid or expired token' }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
        where: { emailVerificationToken: token, emailVerificationExpiry: { gt: new Date() } },
    });

    if (!user) {
        return NextResponse.json({ error: 'Error: Invalid or expired token' }, { status: 400 });
    }

    await prisma.user.update({
        where: { id: user.id },
        data: {
            emailVerified: new Date(),
            emailVerificationToken: null,
            emailVerificationExpiry: null,
        },
    });

    return NextResponse.json({ ok: true });
}
