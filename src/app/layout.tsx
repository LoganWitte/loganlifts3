import type { Metadata, Viewport } from 'next';
import { Funnel_Display } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';
import Navbar from './components/Navbar';

const font = Funnel_Display({
    weight: ['300', '400', '500', '600', '700', '800'],
    subsets: ['latin'],
});

export const metadata: Metadata = {
    // Pages set their own title, e.g. "Exercises | LoganLifts"
    title: {
        default: 'LoganLifts',
        template: '%s | LoganLifts',
    },
    description: 'Track lifts, view PRs, and estimate your one-rep max.',
    appleWebApp: {
        title: 'LoganLifts',
        statusBarStyle: 'black-translucent', // Shows the navbar behind the status bar, which has white text
    },
};

export const viewport: Viewport = {
    viewportFit: 'cover', // Uses the whole screen. The navbar & <main> are padded to stay clear of the notch & home bar.
    themeColor: '#f97316', // Matches 'theme_color' in manifest.ts
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
    // The page itself scrolls (not an element within it), so browsers restore the scroll position when going back.
    // 'scroll-pt' keeps sections clear of the navbar (which stays at the top) after jumping to them. It's the navbar's
    // height, plus the notch in the installed app.
    return (
        <html lang="en" className={`${font.className} scroll-pt-[calc(4.75rem+env(safe-area-inset-top))] antialiased`}>
            <body className="flex min-h-dvh flex-col bg-stone-400">
                <Providers>
                    <Navbar />
                    <main className="flex flex-1 flex-col items-center bg-stone-400 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-black">
                        {children}
                    </main>
                </Providers>
            </body>
        </html>
    );
}
