import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNotAdminResponse } from '@/lib/moderationServer';

// Admin only. Counts what's waiting for an admin, for the links to the admin pages on '/account'.
// - reportedUsers: users with reports which haven't been handled
// - suggestions: exercises suggested by users
export async function GET() {
    const session = await auth();
    const notAdminResponse = getNotAdminResponse(session);
    if (notAdminResponse !== null) return notAdminResponse;

    const [reportedUsers, suggestions] = await Promise.all([
        prisma.user.count({ where: { reportsReceived: { some: {} } } }),
        prisma.exercise.count({ where: { isSuggested: true } }),
    ]);
    return NextResponse.json({ ok: true, reportedUsers, suggestions });
}
