import type { MetadataRoute } from 'next';

// Used when the site is added to a phone's home screen. Served at '/manifest.webmanifest', and linked by Next.js.
export default function manifest(): MetadataRoute.Manifest {
    return {
        id: '/',
        name: 'LoganLifts',
        short_name: 'LoganLifts',
        description: 'Track lifts, view PRs, and estimate your one-rep max.',
        start_url: '/',
        scope: '/',
        display: 'standalone', // Hides the browser's address bar & buttons
        background_color: '#a6a09b', // stone-400 (tailwinds color palette)
        theme_color: '#f97316', // Matches 'brandColor' in auth.ts
        icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
    };
}
