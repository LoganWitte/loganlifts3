// Server-only helpers which limit how many wrong passwords can be entered, so passwords can't be guessed.
// Used when signing in ('auth.ts') and when changing a password ('/api/account/password').

import { prisma } from '@/lib/prisma';
import { normalizeEmail } from '@/lib/credentialChecks';
import { PASSWORD_ATTEMPTS_WINDOW_MINUTES } from '@/lib/constants';
import { getIp, hash, increment } from '@/lib/rateLimitServer';

// Wrong passwords allowed within the window. Checked in this order, stopping at the first which is over its limit, so
// one person can only use up a small part of an account's overall limit (which would block its owner too).
const MAX_PER_ACCOUNT_AND_IP = 10; // One person guessing one account's password
const MAX_PER_IP = 50; // One person trying many accounts. Higher, as an IP address can be shared (e.g. a gym's Wi-Fi).
const MAX_PER_ACCOUNT = 100; // Many IP addresses guessing one account's password

type AttemptKeys = { accountAndIp: string; ip: string; account: string };

// Counts an attempt before its password is checked, so many attempts at once can't get past the limit.
// Returns false if there have been too many, in which case the password must not be checked.
// Call 'forgetPasswordAttempt' afterwards if the password was correct.
export async function countPasswordAttempt(email: string, req: Request): Promise<boolean> {
    const keys = getKeys(email, req);
    try {
        return (
            (await increment(keys.accountAndIp, PASSWORD_ATTEMPTS_WINDOW_MINUTES)) <= MAX_PER_ACCOUNT_AND_IP &&
            (await increment(keys.ip, PASSWORD_ATTEMPTS_WINDOW_MINUTES)) <= MAX_PER_IP &&
            (await increment(keys.account, PASSWORD_ATTEMPTS_WINDOW_MINUTES)) <= MAX_PER_ACCOUNT
        );
    } catch (error) {
        // A problem with the limit shouldn't stop everyone from signing in
        console.error('Password attempt limit error:', error);
        return true;
    }
}

// Undoes 'countPasswordAttempt' after a correct password, and clears this person's previous wrong ones for the account
export async function forgetPasswordAttempt(email: string, req: Request): Promise<void> {
    const keys = getKeys(email, req);
    try {
        await prisma.$transaction([
            prisma.passwordAttempts.deleteMany({ where: { key: keys.accountAndIp } }),
            prisma.passwordAttempts.updateMany({
                where: { key: { in: [keys.ip, keys.account] }, count: { gt: 0 } },
                data: { count: { decrement: 1 } },
            }),
            prisma.passwordAttempts.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
        ]);
    } catch (error) {
        console.error('Password attempt limit error:', error);
    }
}

// Clears an account's wrong passwords after its password is reset by email, so the new one can be used immediately
export async function clearPasswordAttempts(email: string, req: Request): Promise<void> {
    const keys = getKeys(email, req);
    try {
        await prisma.passwordAttempts.deleteMany({ where: { key: { in: [keys.accountAndIp, keys.account] } } });
    } catch (error) {
        console.error('Password attempt limit error:', error);
    }
}

function getKeys(email: string, req: Request): AttemptKeys {
    const account = normalizeEmail(email);
    const ip = getIp(req);
    return {
        accountAndIp: hash(`account-ip:${account}:${ip}`),
        ip: hash(`ip:${ip}`),
        account: hash(`account:${account}`),
    };
}
