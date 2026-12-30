import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse } from '@/lib/accountServer';

// Fetches the user's machines, by name. Usage: GET '/api/machines/get'
export async function GET() {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }

    const machines = await prisma.machine.findMany({
        where: { userId: session.user.id },
        select: { id: true, name: true },
    });
    machines.sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ ok: true, machines });
}
