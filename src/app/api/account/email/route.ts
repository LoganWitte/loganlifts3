import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { deleteExpiredAccounts, getNoUserResponse } from '@/lib/accountServer';
import {
    EMAIL_CHANGE_CODE_LENGTH,
    EMAIL_CHANGE_EXPIRY_MINUTES,
    RESEND_COOLDOWN_MS,
    TOO_MANY_EMAILS_ERROR,
    TOO_MANY_PASSWORDS_ERROR,
} from '@/lib/constants';
import { checkEmail, normalizeEmail } from '@/lib/credentialChecks';
import { NO_EMAIL_CHANGE, hashEmailChangeCode } from '@/lib/emailChangeServer';
import { countEmail } from '@/lib/emailLimitServer';
import { buildEmail } from '@/lib/emailTemplate';
import { countPasswordAttempt, forgetPasswordAttempt } from '@/lib/passwordAttemptsServer';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

const resend = new Resend(process.env.AUTH_RESEND_KEY);

// Starts changing the user's email address, by sending a code to the new one. Nothing changes until the code is entered
// ('/api/account/email/confirm').
// A code is used rather than a link, so if the address was mistyped, whoever owns it can't take over the account.
// - newEmail: the new email address.
// - currentPassword: required if the user has a password.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const body = await readJsonBody(req);
    const rawEmail = toStringValue(body.newEmail);
    const currentPassword = toStringValue(body.currentPassword);

    const emailCheck = checkEmail(rawEmail);
    if (!emailCheck.status) {
        return NextResponse.json(
            { error: 'Invalid email provided.', details: { email: emailCheck.errors } },
            { status: 400 },
        );
    }
    const newEmail = normalizeEmail(rawEmail);

    const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, email: true, password: true, lastVerificationEmailSentAt: true },
    });
    if (!user?.email) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (newEmail === normalizeEmail(user.email)) {
        return NextResponse.json(
            { error: 'Invalid email provided.', details: { email: ['This is already your email address.'] } },
            { status: 400 },
        );
    }

    if (user.password) {
        if (currentPassword.length === 0) {
            return NextResponse.json(
                { error: 'Password required.', details: { password: ['Current password missing.'] } },
                { status: 400 },
            );
        }
        if (!(await countPasswordAttempt(user.email, req))) {
            return NextResponse.json({ error: TOO_MANY_PASSWORDS_ERROR }, { status: 429 });
        }
        if (!(await bcrypt.compare(currentPassword, user.password))) {
            return NextResponse.json(
                { error: 'Incorrect password.', details: { password: ['Current password is incorrect.'] } },
                { status: 401 },
            );
        }
        await forgetPasswordAttempt(user.email, req);
    }

    // Also revealed when signing up
    await deleteExpiredAccounts();
    if (await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } })) {
        return NextResponse.json(
            { error: 'Invalid email provided.', details: { email: ['Another account already uses this email.'] } },
            { status: 409 },
        );
    }

    if (user.lastVerificationEmailSentAt) {
        const elapsed = Date.now() - user.lastVerificationEmailSentAt.getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
            const secondsLeft = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
            return NextResponse.json(
                { error: `Please wait ${secondsLeft}s before requesting another email.` },
                { status: 429 },
            );
        }
    }
    if (!(await countEmail(req))) {
        return NextResponse.json({ error: TOO_MANY_EMAILS_ERROR }, { status: 429 });
    }

    const code = String(crypto.randomInt(10 ** EMAIL_CHANGE_CODE_LENGTH)).padStart(EMAIL_CHANGE_CODE_LENGTH, '0');

    // Replaces any previous change in progress
    await prisma.user.update({
        where: { id: user.id },
        data: {
            pendingEmail: newEmail,
            emailChangeCode: hashEmailChangeCode(user.id, code),
            emailChangeExpiry: new Date(Date.now() + EMAIL_CHANGE_EXPIRY_MINUTES * 60 * 1000),
            emailChangeAttempts: 0,
            lastVerificationEmailSentAt: new Date(),
        },
    });

    const { error: emailError } = await resend.emails.send({
        from: process.env.NEXT_PUBLIC_EMAIL_FROM!,
        to: newEmail,
        subject: 'LoganLifts - Confirm your new email',
        ...buildEmail({
            heading: 'Your code for changing your LoganLifts email',
            code,
            note: `Enter this code on your account page. It expires in ${EMAIL_CHANGE_EXPIRY_MINUTES} minutes.`,
        }),
    });

    if (emailError) {
        console.error('Email change error:', emailError);

        // Clears the cooldown too, so another email can be requested immediately
        await prisma.user.update({
            where: { id: user.id },
            data: { ...NO_EMAIL_CHANGE, lastVerificationEmailSentAt: null },
        });
        return NextResponse.json({ error: 'The email could not be sent. Please try again later.' }, { status: 502 });
    }

    return NextResponse.json({ ok: true, pendingEmail: newEmail });
}

// Cancels changing the user's email address
export async function DELETE() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    await prisma.user.update({ where: { id: session.user.id }, data: NO_EMAIL_CHANGE, select: { id: true } });

    return NextResponse.json({ ok: true });
}
