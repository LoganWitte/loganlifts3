// Client-safe helper for displaying profile photos using 'next/image'.

import type { ImageLoader } from 'next/image';

const CLOUDINARY_UPLOAD_PATH = '/image/upload/';

// Resizes the photo using Cloudinary, e.g. '.../image/upload/f_auto,c_limit,w_384,q_auto/v1712345678/...'
const cloudinaryLoader: ImageLoader = ({ src, width }) => {
    return src.replace(CLOUDINARY_UPLOAD_PATH, `${CLOUDINARY_UPLOAD_PATH}f_auto,c_limit,w_${width},q_auto/`);
};

// Returns the 'loader' prop for a profile photo's <Image>.
// Photos stored in Cloudinary are loaded directly from it, rather than through '/_next/image'. Next.js keeps its own cached
// copy of each image for hours, which can't be cleared when a photo is removed.
// Other images (the default avatar, or a photo still hosted by an OAuth provider) use the default loader.
export function getProfilePhotoLoader(src: string | null | undefined): ImageLoader | undefined {
    return src?.startsWith('https://res.cloudinary.com/') ? cloudinaryLoader : undefined;
}
