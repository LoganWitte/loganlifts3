import type { NextConfig } from 'next';

const SECURITY_HEADERS = [
    // Stops other sites from displaying this one inside of their own pages. The second is for older browsers.
    { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
    { key: 'X-Frame-Options', value: 'DENY' },
    // Stops browsers from guessing a file's type, which could run an uploaded file as a script
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // Links to other sites only share this site's address, not the page or its search params
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // Features this site doesn't use
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
    poweredByHeader: false,
    async headers() {
        // Excludes resized images, as Next.js sets a stricter policy for them
        return [{ source: '/((?!_next/image).*)', headers: SECURITY_HEADERS }];
    },
    images: {
        // Opens images in the browser rather than downloading them (e.g. "Open image in new tab").
        // Keep SVGs disabled ('dangerouslyAllowSVG') while this is set, as they can contain scripts.
        contentDispositionType: 'inline',
        // Only for photos still hosted by an OAuth provider. Photos in Cloudinary are loaded directly from it (see
        // lib/profilePhotoLoader.ts), so it isn't listed, as that would allow images from anyone's Cloudinary account.
        remotePatterns: [
            {
                protocol: 'https',
                // Allows profile images from Google OAuth provider
                hostname: '*.googleusercontent.com',
            },
            {
                protocol: 'https',
                // Allows profile images from GitHub OAuth provider
                hostname: 'avatars.githubusercontent.com',
            },
        ],
    },
};

export default nextConfig;
