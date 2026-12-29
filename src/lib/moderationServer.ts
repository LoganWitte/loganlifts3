// Server-only helpers for handling reports, shared by the '/api/reports/*' & '/api/account/notices' routes

import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';
import { getNoUserResponse } from '@/lib/accountServer';
import type { ForcedPrivate } from '@/lib/models';
import { isForcedPrivate } from '@/lib/profileServer';

// Returns an error for anyone who isn't an admin, or null for admins.
// 'isAdmin' is set from the database in 'auth.ts', so no extra lookup is needed.
export function getNotAdminResponse(session: Session | null) {
    if (!session?.user?.id) return getNoUserResponse(session);
    if (!session.user.isAdmin) {
        return NextResponse.json({ error: 'Only admins may handle reports.' }, { status: 403 });
    }
    return null;
}

export function toForcedPrivate(user: {
    forcedPrivate: boolean;
    forcedPrivateUntil: Date | null;
}): ForcedPrivate | null {
    return isForcedPrivate(user) ? { until: user.forcedPrivateUntil?.toISOString() ?? null } : null;
}

// Whether a past decision to make a profile private still applies
export function isForcePrivateActive(moderation: {
    actions: string[];
    forcedPrivateUntil: Date | null;
    endedAt: Date | null;
}): boolean {
    return (
        moderation.actions.includes('ForcePrivate') &&
        moderation.endedAt === null &&
        (moderation.forcedPrivateUntil === null || moderation.forcedPrivateUntil > new Date())
    );
}
