import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { deleteExpiredAccounts } from '@/lib/accountServer';

export async function POST(req: Request) {
    const { token } = await readJsonBody(req);

    // Prisma ignores undefined filters, so a missing token would match any user with a pending verification
    if (typeof token !== 'string' || token.length === 0) {
        return NextResponse.json({ error: 'Error: Invalid or expired token' }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
        where: { emailVerificationToken: token, emailVerificationExpiry: { gt: new Date() } },
    });

    if (!user) {
        await deleteExpiredAccounts(); // The link may have just expired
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
