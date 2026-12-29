// Server-only helpers for limiting how often something can be done. Used for wrong passwords ('passwordAttemptsServer.ts'),
// for emails sent ('emailLimitServer.ts'), reports, & suggested exercises. Counts are stored in 'PasswordAttempts' (see schema.prisma).

import crypto from 'crypto';
import { prisma } from '@/lib/prisma';

// Adds 1 to a count, starting again from 1 if it has expired. Done in one query, so simultaneous attempts are all counted.
export async function increment(key: string, windowMinutes: number): Promise<number> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowMinutes * 60 * 1000);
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

// Minutes until a count starts again, rounded up
export async function getMinutesLeft(key: string): Promise<number> {
    const row = await prisma.passwordAttempts.findUnique({ where: { key }, select: { expiresAt: true } });
    return Math.max(Math.ceil(((row?.expiresAt.getTime() ?? 0) - Date.now()) / (60 * 1000)), 1);
}

// Used for keys, so email & IP addresses aren't stored
export function hash(value: string): string {
    return crypto.createHmac('sha256', process.env.AUTH_SECRET!).update(value).digest('hex');
}

// Vercel sets this header itself, so it can't be faked by the sender
export function getIp(req: Request): string {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    if (!ip.includes(':') || ip.includes('.')) return ip;

    // One person usually has a whole range of IPv6 addresses, which share the first 4 of their 8 groups
    const [start, end] = ip.split('::');
    const startGroups = start === '' ? [] : start.split(':');
    const endGroups = end ? end.split(':') : [];
    const missingGroups = end === undefined ? 0 : Math.max(0, 8 - startGroups.length - endGroups.length);
    return [...startGroups, ...Array<string>(missingGroups).fill('0'), ...endGroups].slice(0, 4).join(':');
}
