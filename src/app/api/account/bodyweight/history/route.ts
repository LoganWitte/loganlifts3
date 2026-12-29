import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';

// Fetches every body weight the user has recorded, oldest first: those set from '/account', & those saved with lifts.
// Private to the user, whatever their privacy settings are.
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const [entries, lifts] = await Promise.all([
        prisma.bodyWeightEntry.findMany({
            where: { userId },
            orderBy: { time: 'asc' },
            select: { id: true, weight: true, time: true },
        }),
        prisma.lift.findMany({
            where: { userId, bodyWeight: { not: null } },
            orderBy: { time: 'asc' },
            select: { bodyWeight: true, time: true },
        }),
    ]);

    return NextResponse.json({
        ok: true,
        entries,
        liftWeights: lifts.map(({ bodyWeight, time }) => ({ weight: bodyWeight, time })),
    });
}
