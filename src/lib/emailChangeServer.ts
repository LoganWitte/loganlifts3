// Server-only helpers for changing a user's email address, shared by the '/api/account/email' routes

import { hash } from '@/lib/rateLimitServer';

// Clears a change in progress
export const NO_EMAIL_CHANGE = {
    pendingEmail: null,
    emailChangeCode: null,
    emailChangeExpiry: null,
    emailChangeAttempts: 0,
};

// Codes are stored hashed, so they can't be read from the database
export function hashEmailChangeCode(userId: string, code: string): string {
    return hash(`email-change:${userId}:${code}`);
}
