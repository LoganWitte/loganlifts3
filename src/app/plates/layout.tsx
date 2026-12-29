import type { Metadata } from 'next';

// Sets the page's title, as 'page.tsx' is a client component
export const metadata: Metadata = {
    title: 'Plate calculator',
    description: 'See which plates to load on each side of the bar, with warm-up sets, in pounds or kilograms.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
