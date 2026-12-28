import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { readJsonBody, toStringValue } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';
import { TOO_MANY_PASSWORDS_ERROR } from '@/lib/constants';
import { checkPassword, CheckResponse } from '@/lib/credentialChecks';
import { countPasswordAttempt, forgetPasswordAttempt } from '@/lib/passwordAttemptsServer';

export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const body = await readJsonBody(req);
    const currentPassword = toStringValue(body.currentPassword);
    const newPassword = toStringValue(body.newPassword);

    const passwordCheck: CheckResponse = checkPassword(newPassword);

    if (!passwordCheck.status) {
        return NextResponse.json(
            { error: 'Invalid password provided.', details: { password: passwordCheck.errors } },
            { status: 400 },
        );
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (user.password) {
        // Changing an existing password — require current password
        if (!currentPassword) {
            return NextResponse.json({ error: 'Current password required.' }, { status: 400 });
        }

        if (!(await countPasswordAttempt(session.user.email, req))) {
            return NextResponse.json({ error: TOO_MANY_PASSWORDS_ERROR }, { status: 429 });
        }

        const isValid = await bcrypt.compare(currentPassword, user.password);
        if (!isValid) {
            return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
        }
        await forgetPasswordAttempt(session.user.email, req);
    }
    // else: no existing password, nothing to confirm — proceed directly

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Changing an existing password signs out every other device (see 'jwt' in auth.ts)
    const signOutOthers = user.password !== null;

    await prisma.user.update({
        where: { email: session.user.email },
        data: {
            password: hashedPassword,
            ...(signOutOthers ? { sessionsValidFrom: new Date(), keptSessionId: session.sessionId ?? null } : {}),
        },
    });

    return NextResponse.json({ ok: true, signedOutOthers: signOutOthers });
}
