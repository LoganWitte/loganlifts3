'use client';

// Runs while the browser is still reading the page, so it can change what's above it before anything is displayed.
// It only runs when the page is loaded, not after following a link within the site. React warns about scripts it can't run,
// so they're given a different type then.
// See 'preventing-flash-before-hydration.md' in the Next.js docs.
const InlineScript = ({ html }: { html: string }) => {
    return (
        <script
            type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
};

export default InlineScript;
