import { auth } from '@/auth';
import { deleteExpiredAccounts, getNoUserResponse, isUniqueError } from '@/lib/accountServer';
import { checkUsername } from '@/lib/credentialChecks';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const rawUsername = toStringValue((await readJsonBody(req)).newUsername);

    const usernameCheck = checkUsername(rawUsername);

    if (!usernameCheck.status) {
        return NextResponse.json(
            { error: 'Invalid username provided.', details: { password: usernameCheck.errors } },
            { status: 400 },
        );
    }

    const newUsername = rawUsername.trim(); // 'checkUsername' ignores surrounding spaces, so they must not be saved

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    await deleteExpiredAccounts();

    // Ignores capitalization, like the database does (see 'name' in schema.prisma)
    const userWithName = await prisma.user.findFirst({
        where: { name: newUsername },
    });

    if (userWithName) {
        if (userWithName.id === user.id) {
            // Users may change the capitalization of their own username
            if (userWithName.name === newUsername) {
                return NextResponse.json(
                    { error: 'Username already associated with current account.' },
                    { status: 409 },
                );
            }
        } else {
            return NextResponse.json({ error: 'Username already in use by another user.' }, { status: 409 });
        }
    }

    try {
        await prisma.user.update({
            where: { email: session.user.email },
            data: { name: newUsername },
        });
    } catch (error) {
        // The username was taken by someone else since the check above
        if (!isUniqueError(error)) throw error;
        return NextResponse.json({ error: 'Username already in use by another user.' }, { status: 409 });
    }

    return NextResponse.json({ ok: true });
}
