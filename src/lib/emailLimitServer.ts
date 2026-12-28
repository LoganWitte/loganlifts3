// Server-only helpers which limit how many emails one person can have sent (sign-in links, email verification, password
// resets, and new accounts), so they can't use up the site's daily emails or create accounts in bulk.

import { prisma } from '@/lib/prisma';
import { getIp, hash, increment } from '@/lib/rateLimitServer';

// Per IP address. High enough for a few people sharing one (e.g. a gym's Wi-Fi).
const LIMITS = [
    { name: 'hour', max: 10, windowMinutes: 60 },
    { name: 'day', max: 30, windowMinutes: 24 * 60 },
];

// Counts an email before it's sent. Returns false if there have been too many, in which case it must not be sent.
// Call this before looking up an email address, so the limit doesn't reveal which ones have an account.
export async function countEmail(req: Request): Promise<boolean> {
    try {
        await prisma.passwordAttempts.deleteMany({ where: { expiresAt: { lt: new Date() } } });
        for (const { name, max, windowMinutes } of LIMITS) {
            if ((await increment(getKey(name, req), windowMinutes)) > max) return false;
        }
        return true;
    } catch (error) {
        // A problem with the limit shouldn't stop everyone's emails
        console.error('Email limit error:', error);
        return true;
    }
}

// Whether an email could be sent now, without counting one
export async function canSendEmail(req: Request): Promise<boolean> {
    try {
        const rows = await prisma.passwordAttempts.findMany({
            where: { key: { in: LIMITS.map(({ name }) => getKey(name, req)) }, expiresAt: { gte: new Date() } },
        });
        return LIMITS.every(({ name, max }) => (rows.find((row) => row.key === getKey(name, req))?.count ?? 0) < max);
    } catch (error) {
        console.error('Email limit error:', error);
        return true;
    }
}

function getKey(name: string, req: Request): string {
    return hash(`email-${name}:${getIp(req)}`);
}
