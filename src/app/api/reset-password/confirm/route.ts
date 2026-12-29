import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { readJsonBody, toStringValue } from '@/lib/requestBody';
import { checkPassword } from '@/lib/credentialChecks';
import { clearPasswordAttempts } from '@/lib/passwordAttemptsServer';

export async function POST(req: Request) {
    const body = await readJsonBody(req);
    const { token } = body;
    const newPassword = toStringValue(body.newPassword);

    // Prisma ignores undefined filters, so a missing token would match any user with a pending reset
    if (typeof token !== 'string' || token.length === 0) {
        return NextResponse.json(
            { error: 'This reset link has expired or was already used.', linkInvalid: true },
            { status: 400 },
        );
    }

    const passwordCheck = checkPassword(newPassword);

    if (!passwordCheck.status) {
        return NextResponse.json(
            { error: 'Invalid password provided.', details: { password: passwordCheck.errors } },
            { status: 400 },
        );
    }

    const user = await prisma.user.findFirst({
        where: { resetToken: token, resetTokenExpiry: { gt: new Date() } },
    });

    if (!user) {
        return NextResponse.json(
            { error: 'This reset link has expired or was already used.', linkInvalid: true },
            { status: 400 },
        );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Also verifies users email, and signs out every device (see 'jwt' in auth.ts)
    await prisma.user.update({
        where: { id: user.id },
        data: {
            password: hashedPassword,
            sessionsValidFrom: new Date(),
            keptSessionId: null,
            resetToken: null,
            resetTokenExpiry: null,
            emailVerified: new Date(),
            emailVerificationToken: null,
            emailVerificationExpiry: null,
        },
    });

    if (user.email) await clearPasswordAttempts(user.email, req);

    return NextResponse.json({ ok: true });
}
