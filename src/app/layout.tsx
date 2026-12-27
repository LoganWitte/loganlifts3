import type { Metadata } from 'next';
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
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
    // The page itself scrolls (not an element within it), so browsers restore the scroll position when going back.
    // 'scroll-pt-19' keeps sections clear of the navbar (which stays at the top) after jumping to them.
    return (
        <html lang="en" className={`${font.className} scroll-pt-19 antialiased`}>
            <body className="flex min-h-dvh flex-col bg-stone-400">
                <Providers>
                    <Navbar />
                    <main className="flex flex-1 flex-col items-center bg-stone-400 text-black">{children}</main>
                </Providers>
            </body>
        </html>
    );
}
