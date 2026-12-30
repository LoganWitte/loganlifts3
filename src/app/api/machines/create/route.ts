import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse, isUniqueError } from '@/lib/accountServer';
import { MAX_MACHINES } from '@/lib/constants';
import { checkMachineName, normalizeMachineName } from '@/lib/machineChecks';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

// Adds a machine to the user's list. Request body: { name: string }
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const name = toStringValue((await readJsonBody(req)).name);
    const machines = await prisma.machine.findMany({ where: { userId }, select: { id: true, name: true } });

    const nameCheck = checkMachineName(name, machines);
    if (!nameCheck.status) {
        return NextResponse.json({ error: nameCheck.errors[0] }, { status: 400 });
    }
    if (machines.length >= MAX_MACHINES) {
        return NextResponse.json({ error: `You can have up to ${MAX_MACHINES} machines.` }, { status: 400 });
    }

    try {
        const machine = await prisma.machine.create({
            data: { userId, name: normalizeMachineName(name) },
            select: { id: true, name: true },
        });
        return NextResponse.json({ ok: true, machine });
    } catch (error) {
        if (!isUniqueError(error)) throw error; // Added twice at the same time
        return NextResponse.json({ error: 'You already have a machine with this name.' }, { status: 400 });
    }
}
