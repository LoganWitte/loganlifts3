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
    return (
        <html lang="en" className={`${font.className} h-full antialiased`}>
            <body className="flex h-full flex-col">
                <Providers>
                    <Navbar />
                    <main className="flex flex-1 flex-col items-center overflow-y-auto bg-stone-400 text-black">
                        {children}
                    </main>
                </Providers>
            </body>
        </html>
    );
}
