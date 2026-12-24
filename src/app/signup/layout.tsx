import type { Metadata } from "next";

// Sets the page's title, as 'page.tsx' is a client component
export const metadata: Metadata = { title: "Sign up" };

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
