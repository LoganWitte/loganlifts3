import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { getNoUserResponse, isUniqueError } from '@/lib/accountServer';
import { checkMachineName, normalizeMachineName } from '@/lib/machineChecks';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

// Renames one of the user's machines, including for lifts which used it. Request body: { id: string, name: string }
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const userId = session.user.id;

    const body = await readJsonBody(req);
    const id = toStringValue(body.id);
    const name = toStringValue(body.name);
    const machines = await prisma.machine.findMany({ where: { userId }, select: { id: true, name: true } });

    // 404 for other users' machines, to avoid revealing their existence
    if (!machines.some((machine) => machine.id === id)) {
        return NextResponse.json({ error: 'Machine not found.' }, { status: 404 });
    }
    const nameCheck = checkMachineName(
        name,
        machines.filter((machine) => machine.id !== id),
    );
    if (!nameCheck.status) {
        return NextResponse.json({ error: nameCheck.errors[0] }, { status: 400 });
    }

    try {
        const newName = normalizeMachineName(name);
        await prisma.machine.updateMany({ where: { id, userId }, data: { name: newName } });
        return NextResponse.json({ ok: true, machine: { id, name: newName } });
    } catch (error) {
        if (!isUniqueError(error)) throw error;
        return NextResponse.json({ error: 'You already have a machine with this name.' }, { status: 400 });
    }
}
