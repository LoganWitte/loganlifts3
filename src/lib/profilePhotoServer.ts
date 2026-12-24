// Server-only helpers for storing profile photos in Cloudinary. Shared by 'auth.ts' and the '/api/account/*' routes.
// Uses the Cloudinary API secret, so this must never be imported into client components.

import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';

cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const PROFILE_PHOTO_FOLDER = 'loganlifts/profile-photos';

// Extracts the public ID of a profile photo from its Cloudinary URL. The version (e.g. 'v1712345678/') isn't part of the public ID.
// Format: https://res.cloudinary.com/[cloud_name]/image/upload/[version]/[public_id].[extension]
// Returns null for any other URL (e.g. a photo still hosted by an OAuth provider)
function extractPublicId(imageUrl: string): string | null {
    const match = imageUrl.match(/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?(.+)\.[^./]+$/);
    return match !== null && match[1].startsWith(`${PROFILE_PHOTO_FOLDER}/`) ? match[1] : null;
}

// Uploads a profile photo, returning its URL. Throws if the upload fails.
// The public ID is random, so the URL can't be guessed from the user's id (which is public, in '/profiles/[id]').
// Each upload gets a new URL, so any previous photo must be deleted separately using 'deleteProfilePhoto'.
export async function uploadProfilePhoto(buffer: Buffer): Promise<string> {
    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: PROFILE_PHOTO_FOLDER,
                public_id: crypto.randomUUID(),
                format: 'webp', // Force webp storage
                resource_type: 'image',
                quality: 'auto:best',
                fetch_format: 'auto',
            },
            (error, result) => {
                if (error) reject(error);
                else resolve(result as { secure_url: string });
            },
        );
        stream.end(buffer);
    });

    return result.secure_url;
}

// Moves a profile photo to a new random address, returning its new URL. The old address stops working, including copies
// cached by Cloudinary's CDN ('invalidate'). Throws if the move fails.
// Returns null for photos which aren't stored in Cloudinary, or no longer exist.
export async function moveProfilePhoto(imageUrl: string): Promise<string | null> {
    const publicId = extractPublicId(imageUrl);
    if (publicId === null) return null;

    try {
        const result = await cloudinary.uploader.rename(publicId, `${PROFILE_PHOTO_FOLDER}/${crypto.randomUUID()}`, {
            invalidate: true,
        });
        return result.secure_url;
    } catch (error) {
        if ((error as { http_code?: number })?.http_code === 404) return null;
        throw error;
    }
}

// Deletes a profile photo, including copies cached by Cloudinary's CDN ('invalidate'). Throws if the deletion fails.
// Does nothing for photos which aren't stored in Cloudinary, or have already been deleted.
export async function deleteProfilePhoto(imageUrl: string): Promise<void> {
    const publicId = extractPublicId(imageUrl);
    if (publicId === null) return;

    const response = await cloudinary.uploader.destroy(publicId, { invalidate: true });
    if (response.result !== 'ok' && response.result !== 'not found') {
        throw new Error(`Cloudinary failed to delete '${publicId}': ${response.result}`);
    }
}
