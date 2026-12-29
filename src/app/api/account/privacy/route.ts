import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { deleteProfilePhoto, moveProfilePhoto } from '@/lib/profilePhotoServer';
import { isForcedPrivate } from '@/lib/profileServer';
import { NextResponse } from 'next/server';
import { readJsonBody } from '@/lib/requestBody';
import { getNoUserResponse } from '@/lib/accountServer';
import { PRIVACY_SETTING_KEYS, type UpdatePrivacyRequest } from '@/lib/models';

// Gives the user's photo a new address. Returns whether it succeeded.
async function changePhotoAddress(userId: string, oldUrl: string): Promise<boolean> {
    try {
        const newUrl = await moveProfilePhoto(oldUrl);
        if (newUrl === null) return true; // Nothing to move

        // Only updated if the photo hasn't been replaced or removed in the meantime
        const { count } = await prisma.user.updateMany({
            where: { id: userId, image: oldUrl },
            data: { image: newUrl },
        });
        if (count === 0) await deleteProfilePhoto(newUrl);

        return true;
    } catch (error) {
        console.error('Profile photo address change error:', oldUrl, error);
        return false;
    }
}

// Updates any subset of the user's privacy settings. Used by the 'Privacy settings' section in '/account'.
// - profilePublic, profilePhotoPublic, bioPublic, bodyWeightPublic, liftsPublic: boolean. Omit to leave unchanged.
// The sub-flags keep their values while the profile is private, and only apply once it is public.
// A profile can't be made public while an admin has made it private ('isForcedPrivate').
// It also can't be without a username, as the username is what identifies it publicly.
// When the photo stops being public (by hiding it, or making the profile private), it is moved to a new address, so
// anyone who saved the old one can't keep opening it. If that fails, the settings are still saved & 'warning' is returned.
// Returns all five saved values, so the page can display them without waiting for the session to refresh.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.email) {
        return getNoUserResponse(session);
    }

    const body = await readJsonBody(req);

    const data: UpdatePrivacyRequest = {};
    for (const key of PRIVACY_SETTING_KEYS) {
        const value = body?.[key];
        if (value === undefined) continue;
        if (typeof value !== 'boolean') {
            return NextResponse.json({ error: `Invalid value provided for '${key}'.` }, { status: 400 });
        }
        data[key] = value;
    }

    if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
        where: { email: session.user.email },
        select: {
            id: true,
            name: true,
            image: true,
            profilePublic: true,
            profilePhotoPublic: true,
            forcedPrivate: true,
            forcedPrivateUntil: true,
        },
    });

    if (!user) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (data.profilePublic === true && !user.name) {
        return NextResponse.json({ error: 'Set a username before making your profile public.' }, { status: 400 });
    }

    if (data.profilePublic === true && isForcedPrivate(user)) {
        return NextResponse.json(
            { error: 'An admin has made your profile private. The top of this page has more information.' },
            { status: 403 },
        );
    }

    const updated = await prisma.user.update({
        where: { id: user.id },
        data,
        select: {
            profilePublic: true,
            profilePhotoPublic: true,
            bioPublic: true,
            bodyWeightPublic: true,
            liftsPublic: true,
        },
    });

    // The settings are saved first, so a problem with Cloudinary never stops a user from hiding their profile
    const photoWasPublic = user.profilePublic && user.profilePhotoPublic;
    const photoIsPublic = updated.profilePublic && updated.profilePhotoPublic;
    if (user.image && photoWasPublic && !photoIsPublic && !(await changePhotoAddress(user.id, user.image))) {
        return NextResponse.json({
            ok: true,
            ...updated,
            warning:
                'Your photo is hidden, but anyone who saved its link may still be able to open it. To fix this, remove your photo or upload it again.',
        });
    }

    return NextResponse.json({ ok: true, ...updated });
}
