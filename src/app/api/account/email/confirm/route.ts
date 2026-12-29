import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { deleteExpiredAccounts, getNoUserResponse, isUniqueError } from '@/lib/accountServer';
import { CONTACT_EMAIL, MAX_EMAIL_CHANGE_ATTEMPTS } from '@/lib/constants';
import { NO_EMAIL_CHANGE, hashEmailChangeCode } from '@/lib/emailChangeServer';
import { buildEmail } from '@/lib/emailTemplate';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

const resend = new Resend(process.env.AUTH_RESEND_KEY);

// Finishes changing the user's email address, using the code sent to the new one by '/api/account/email'.
// - code: the code. Spaces are ignored.
// Errors include 'ended: true' if the code can no longer be used, so the user must start again.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const code = toStringValue((await readJsonBody(req)).code).replace(/\s/g, '');
    if (code.length === 0) {
        return NextResponse.json({ error: 'Code missing.' }, { status: 400 });
    }

    // Counted before the code is checked, so many attempts at once can't get past the limit
    const counted = await prisma.user.updateMany({
        where: {
            id: userId,
            pendingEmail: { not: null },
            emailChangeExpiry: { gt: new Date() },
            emailChangeAttempts: { lt: MAX_EMAIL_CHANGE_ATTEMPTS },
        },
        data: { emailChangeAttempts: { increment: 1 } },
    });
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, pendingEmail: true, emailChangeCode: true, emailChangeAttempts: true },
    });
    if (counted.count === 0 || !user?.pendingEmail) {
        return NextResponse.json(
            { error: 'This code has expired. Enter your new email again for another one.', ended: true },
            { status: 400 },
        );
    }

    if (user.emailChangeCode !== hashEmailChangeCode(userId, code)) {
        const attemptsLeft = MAX_EMAIL_CHANGE_ATTEMPTS - user.emailChangeAttempts;
        if (attemptsLeft <= 0) {
            await prisma.user.update({ where: { id: userId }, data: NO_EMAIL_CHANGE, select: { id: true } });
            return NextResponse.json(
                { error: 'Too many incorrect codes. Enter your new email again for another one.', ended: true },
                { status: 400 },
            );
        }
        return NextResponse.json(
            { error: `Incorrect code. ${attemptsLeft} ${attemptsLeft === 1 ? 'try' : 'tries'} left.` },
            { status: 400 },
        );
    }

    await deleteExpiredAccounts(); // One may have used this email
    try {
        await prisma.user.update({
            where: { id: userId },
            data: {
                ...NO_EMAIL_CHANGE,
                email: user.pendingEmail,
                emailVerified: new Date(),
                // Links already sent to the old email must stop working, as its owner may no longer be the user
                resetToken: null,
                resetTokenExpiry: null,
                emailVerificationToken: null,
                emailVerificationExpiry: null,
            },
            select: { id: true },
        });
    } catch (error) {
        if (!isUniqueError(error)) throw error;
        // Someone else started using it after the code was sent
        await prisma.user.update({ where: { id: userId }, data: NO_EMAIL_CHANGE, select: { id: true } });
        return NextResponse.json({ error: 'Another account already uses this email.', ended: true }, { status: 409 });
    }

    // Sign-in links sent to the old email would create a new account
    if (user.email) await prisma.verificationToken.deleteMany({ where: { identifier: user.email } });

    // Tells the old email, in case someone else did this. The change is already made, so a failure is only logged.
    if (user.email) {
        const { error: emailError } = await resend.emails.send({
            from: process.env.NEXT_PUBLIC_EMAIL_FROM!,
            to: user.email,
            subject: 'LoganLifts - Your email was changed',
            ...buildEmail({
                heading: 'Your LoganLifts email was changed',
                note: `Your account no longer uses this address. Sign in with your new email from now on.`,
                ignoreNote: `If this wasn't you, contact ${CONTACT_EMAIL} straight away.`,
            }),
        });
        if (emailError) console.error('Email change notice error:', emailError);
    }

    return NextResponse.json({ ok: true, email: user.pendingEmail });
}
