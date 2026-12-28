// Server-only helpers which limit how many wrong passwords can be entered, so passwords can't be guessed.
// Used when signing in ('auth.ts') and when changing a password ('/api/account/password').

import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { normalizeEmail } from '@/lib/credentialChecks';
import { PASSWORD_ATTEMPTS_WINDOW_MINUTES } from '@/lib/constants';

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
            (await increment(keys.accountAndIp)) <= MAX_PER_ACCOUNT_AND_IP &&
            (await increment(keys.ip)) <= MAX_PER_IP &&
            (await increment(keys.account)) <= MAX_PER_ACCOUNT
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

// Adds 1 to a count, starting again from 1 if it has expired. Done in one query, so simultaneous attempts are all counted.
async function increment(key: string): Promise<number> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + PASSWORD_ATTEMPTS_WINDOW_MINUTES * 60 * 1000);

    const [row] = await prisma.$queryRaw<{ count: number }[]>`
        INSERT INTO "PasswordAttempts" AS attempts ("key", "count", "expiresAt")
        VALUES (${key}, 1, ${expiresAt})
        ON CONFLICT ("key") DO UPDATE SET
            "count" = CASE WHEN attempts."expiresAt" < ${now} THEN 1 ELSE attempts."count" + 1 END,
            "expiresAt" = CASE WHEN attempts."expiresAt" < ${now} THEN ${expiresAt} ELSE attempts."expiresAt" END
        RETURNING "count"
    `;
    return row.count;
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

function hash(value: string): string {
    return crypto.createHmac('sha256', process.env.AUTH_SECRET!).update(value).digest('hex');
}

// Vercel sets this header itself, so it can't be faked by the sender
function getIp(req: Request): string {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    if (!ip.includes(':') || ip.includes('.')) return ip;

    // One person usually has a whole range of IPv6 addresses, which share the first 4 of their 8 groups
    const [start, end] = ip.split('::');
    const startGroups = start === '' ? [] : start.split(':');
    const endGroups = end ? end.split(':') : [];
    const missingGroups = end === undefined ? 0 : Math.max(0, 8 - startGroups.length - endGroups.length);
    return [...startGroups, ...Array<string>(missingGroups).fill('0'), ...endGroups].slice(0, 4).join(':');
}
