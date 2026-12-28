# Add LoganLifts to the iPhone home screen

This makes LoganLifts installable from Safari, with its own icon, no browser bars, and a layout that fits the notch and home bar.

It needs no new dependencies, database changes, or service worker. Written for Next.js 16.5.3 and the code as of December 28, 2026.

| Step                | What it does                                             | Needed?     |
| ------------------- | -------------------------------------------------------- | ----------- |
| 1. Icons            | Sets the home screen icon                                | Yes         |
| 2. Manifest         | Sets the name, colors, and full-screen display           | Yes         |
| 3. Notch & home bar | Extends the orange navbar behind the status bar          | Recommended |
| 4. Sign-in note     | Explains why email links don't work in the installed app | Recommended |

**Files added:** `src/app/apple-icon.png`, `public/icon-192.png`, `public/icon-512.png`, `src/app/manifest.ts`, `src/lib/useIsStandalone.ts`

**Files changed:** `src/app/layout.tsx`, `src/app/components/Navbar.tsx`, `src/app/login/LoginForm.tsx`

## 1. Create the icons

`public/logo.webp` is square (640×640) with a solid background, so it only needs resizing. Run these from the root of the repo:

```sh
pnpm dlx sharp-cli@6.1.2 -i public/logo.webp -o src/app/apple-icon.png resize 180 180
pnpm dlx sharp-cli@6.1.2 -i public/logo.webp -o public/icon-192.png resize 192 192
pnpm dlx sharp-cli@6.1.2 -i public/logo.webp -o public/icon-512.png resize 512 512
```

- `apple-icon.png` is the one iPhones normally use. Its name and location matter, as Next.js finds it there and adds the `apple-touch-icon` tag.
- The other two are for the manifest, which Android and desktop browsers use.
- Don't round the corners, as iOS does that itself.

## 2. Add the manifest

Create `src/app/manifest.ts`. Next.js serves it at `/manifest.webmanifest` and links to it from every page.

```ts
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
```

To open straight to your exercises instead of the welcome page, set `start_url` to `'/exercises'`. Leave `id` as `'/'`.

`src/proxy.ts` and `next.config.ts` need no changes. The proxy only runs on `/account`, `/admin`, and `/exercises/add`, and the current security headers don't block the manifest or icons.

## 3. Fit the notch and home bar

This draws the page behind the status bar, then pads the navbar and page so nothing is covered. Make all of these changes together, or the navbar will sit underneath the clock.

### `src/app/layout.tsx`

Import the `Viewport` type:

```diff
-import type { Metadata } from 'next';
+import type { Metadata, Viewport } from 'next';
```

Add `appleWebApp` to `metadata`, and export `viewport` below it:

```diff
     description: 'Track lifts, view PRs, and estimate your one-rep max.',
+    appleWebApp: {
+        title: 'LoganLifts',
+        statusBarStyle: 'black-translucent', // Shows the navbar behind the status bar, which has white text
+    },
 };
+
+export const viewport: Viewport = {
+    viewportFit: 'cover', // Uses the whole screen. The navbar & <main> are padded to stay clear of the notch & home bar.
+    themeColor: '#f97316', // Matches 'theme_color' in manifest.ts
+};
```

The navbar is now taller on phones with a notch, so include that in the scroll padding on `<html>`:

```diff
-        <html lang="en" className={`${font.className} scroll-pt-19 antialiased`}>
+        <html lang="en" className={`${font.className} scroll-pt-[calc(4.75rem+env(safe-area-inset-top))] antialiased`}>
```

Pad `<main>`:

```diff
-                    <main className="flex flex-1 flex-col items-center bg-stone-400 text-black">{children}</main>
+                    <main className="flex flex-1 flex-col items-center bg-stone-400 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-black">
+                        {children}
+                    </main>
```

### `src/app/components/Navbar.tsx`

Pad the `<nav>`:

```diff
-        <nav className="sticky top-0 z-10 max-h-dvh w-full overflow-y-auto border-b border-black bg-orange-500">
+        <nav className="sticky top-0 z-10 max-h-dvh w-full overflow-y-auto border-b border-black bg-orange-500 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
```

These insets are 0 on screens without a notch, so desktop looks the same.

## 4. Handle sign-in

The installed app doesn't share cookies with Safari, so you'll need to sign in once more after installing. How each option behaves:

| Option           | In the installed app                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| Email & password | Works, as it never leaves the app                                                                       |
| Google / GitHub  | Should work, but test it. It leaves the site and comes back, which was unreliable on older iOS versions |
| Email link       | **Doesn't work.** The link opens in the browser, so that gets signed in instead of the app              |

Links for verifying an email or resetting a password still work. They finish in the browser, then you sign in from the app.

To explain this on the login page, create `src/lib/useIsStandalone.ts`:

```ts
import { useSyncExternalStore } from 'react';

const STANDALONE_QUERY = '(display-mode: standalone)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(STANDALONE_QUERY);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

// Returns whether the site was opened from the home screen, rather than in a browser tab.
// Always false on the server, then updated once the page loads.
export function useIsStandalone(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(STANDALONE_QUERY).matches,
        () => false,
    );
}
```

Then in `src/app/login/LoginForm.tsx`:

```diff
 import { getSignInRedirect, withSignInRedirect } from '@/lib/signInRedirect';
+import { useIsStandalone } from '@/lib/useIsStandalone';
```

```diff
     const router = useRouter();
+    const isStandalone = useIsStandalone();
```

```diff
                     Sign in with email link
                 </button>

+                {isStandalone && (
+                    <div className="mx-4 mt-1 text-center text-sm">
+                        Email links open in your browser, so they won&apos;t sign you in to this app. Use another option
+                        instead.
+                    </div>
+                )}
+
                 {linkOutput !== '' && (
```

To make email sign-in work inside the app, the email would need to contain a code to type in, rather than a link. That's a larger change to `src/auth.ts` and `src/lib/sendMagicLink.ts`.

## 5. Test it

### On your computer

```sh
pnpm lint
pnpm build
pnpm start
```

- `http://localhost:3000/manifest.webmanifest` shows the manifest.
- `/apple-icon.png`, `/icon-192.png`, and `/icon-512.png` each show the logo.
- The page's `<head>` contains `rel="manifest"` and `rel="apple-touch-icon"`.

### On your iPhone

Deploy first, then open loganlifts.app in Safari. Tap Share → **Add to Home Screen**, leave **Open as Web App** on, and tap **Add**.

- [ ] The icon and name are correct
- [ ] It opens without Safari's address bar
- [ ] The navbar is orange behind the clock, and nothing is covered by it
- [ ] The mobile menu opens and scrolls, including in landscape
- [ ] The bottom of a long page is clear of the home bar
- [ ] Signing in works with a password, Google, and GitHub
- [ ] You're still signed in after closing and reopening the app
- [ ] Logging a lift works

The icon, name, and status bar style are saved when the app is added. **If you change any of them, remove the app from your home screen and add it again.** Other changes show up after a normal deploy.

## Later: logging lifts offline

The installed app still needs a connection. Without one, it won't open, and lifts can't be saved. Supporting this is a separate project with two parts:

1. **Opening offline:** a service worker that caches pages. The Next.js docs suggest [Serwist](https://github.com/serwist/serwist).
2. **Saving offline:** storing new lifts on the phone and sending them to `/api/lifts/create` later. Each lift would need an ID made on the phone, so that a retry can't save it twice.

Try the installed app at the gym first to see whether you need it.
