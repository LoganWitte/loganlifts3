import type { Metadata } from 'next';

// Sets the page's title, as 'page.tsx' is a client component
// Written in full, as the title in '/calculator/layout.tsx' stops the template in the root layout from applying here
export const metadata: Metadata = { title: { absolute: 'Calculation info | LoganLifts' } };

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
