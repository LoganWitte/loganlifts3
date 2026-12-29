import { prisma } from '@/lib/prisma';
import { Resend } from 'resend';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { readJsonBody, toStringValue } from '@/lib/requestBody';
import { checkUsername, checkEmail, checkPassword, normalizeEmail } from '@/lib/credentialChecks';
import { deleteExpiredAccounts, isUniqueError } from '@/lib/accountServer';
import { TOO_MANY_EMAILS_ERROR, VERIFICATION_LINK_EXPIRY_MS } from '@/lib/constants';
import { countEmail } from '@/lib/emailLimitServer';
import { UNVERIFIED_ACCOUNT_NOTE, buildEmail } from '@/lib/emailTemplate';

const resend = new Resend(process.env.AUTH_RESEND_KEY);

const convertToProperName = (name: string) => {
    if (name === 'github') return 'GitHub';
    else return name.charAt(0).toUpperCase() + name.slice(1);
};

export async function POST(req: Request) {
    const body = await readJsonBody(req);
    const rawName = toStringValue(body.name);
    const rawEmail = toStringValue(body.email);
    const password = toStringValue(body.password);

    const usernameCheck = checkUsername(rawName);
    const emailCheck = checkEmail(rawEmail);
    const passwordCheck = checkPassword(password);

    if (!usernameCheck.status || !emailCheck.status || !passwordCheck.status) {
        return NextResponse.json(
            {
                error: 'Invalid credentials provided.',
                details: { username: usernameCheck.errors, email: emailCheck.errors, password: passwordCheck.errors },
            },
            { status: 400 },
        );
    }

    const name = rawName.trim(); // 'checkUsername' ignores surrounding spaces, so they must not be saved
    const email = normalizeEmail(rawEmail);

    await deleteExpiredAccounts();

    const existing = await prisma.user.findUnique({
        where: { email },
        include: { accounts: true },
    });

    if (existing) {
        if (existing.password) {
            return NextResponse.json(
                { error: 'An account with this email already exists. Please sign in instead.' },
                { status: 409 },
            );
        }

        const oauthMethods = existing.accounts.map((a) => convertToProperName(a.provider));
        const allMethods = [...oauthMethods, 'Magic Link'];
        const via =
            allMethods.length > 2
                ? `${allMethods.slice(0, -1).join(', ')}, or ${allMethods[allMethods.length - 1]}`
                : allMethods.length > 1
                  ? `${allMethods.slice(0, -1).join(', ')} or ${allMethods[allMethods.length - 1]}`
                  : allMethods[0];

        return NextResponse.json(
            {
                error: `An account with this email already exists. Sign in via ${via}, then you can add a password from your account settings.`,
            },
            { status: 409 },
        );
    }

    const existingName = await prisma.user.findFirst({
        where: { name },
        include: { accounts: true },
    });

    if (existingName) {
        return NextResponse.json(
            { error: 'An account with this name already exists. Please use another name instead.' },
            { status: 409 },
        );
    }

    // Only counted once the account is about to be created, so choosing a taken username doesn't use up the limit
    if (!(await countEmail(req))) {
        return NextResponse.json({ error: TOO_MANY_EMAILS_ERROR }, { status: 429 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user
        .create({
            data: { email, name, password: hashedPassword },
        })
        .catch((error) => {
            // The name or email was taken by someone else since the checks above
            if (isUniqueError(error)) return null;
            throw error;
        });

    if (!user) {
        return NextResponse.json(
            { error: 'An account with this name or email already exists. Please try again.' },
            { status: 409 },
        );
    }

    // Generate and store a verification token
    const token = crypto.randomBytes(32).toString('hex');
    await prisma.user.update({
        where: { id: user.id },
        data: {
            emailVerificationToken: token,
            emailVerificationExpiry: new Date(Date.now() + VERIFICATION_LINK_EXPIRY_MS),
            lastVerificationEmailSentAt: new Date(),
        },
    });

    // Sends verification email
    const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/verify-email/confirm?token=${token}`;
    const { error: emailError } = await resend.emails.send({
        from: process.env.NEXT_PUBLIC_EMAIL_FROM!,
        to: email,
        subject: 'LoganLifts - Verify your email',
        ...buildEmail({
            heading: 'Verify your email for LoganLifts',
            button: 'Verify email',
            url: verifyUrl,
            note: UNVERIFIED_ACCOUNT_NOTE,
        }),
    });

    // The account still exists if the email fails, so the user is told to request another one
    if (emailError) {
        console.error('Verification email error:', emailError);

        // Clears the cooldown, so another email can be requested immediately
        await prisma.user.update({
            where: { id: user.id },
            data: { lastVerificationEmailSentAt: null },
        });
    }

    return NextResponse.json({ id: user.id, email: user.email, emailSent: !emailError });
}
