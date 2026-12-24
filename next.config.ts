import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    images: {
        // Opens images in the browser rather than downloading them (e.g. "Open image in new tab").
        // Keep SVGs disabled ('dangerouslyAllowSVG') while this is set, as they can contain scripts.
        contentDispositionType: 'inline',
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'loganlifts.app',
            },
            {
                protocol: 'https',
                // Allows profile images from Cloudinary provider
                hostname: 'res.cloudinary.com',
            },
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
