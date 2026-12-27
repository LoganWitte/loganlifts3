import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

// Displayed for addresses which don't match any page
const NotFound = () => {
    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">Page not found</h1>
            <div className="mx-4 mb-2 flex flex-row justify-center sm:text-lg">
                This page doesn&apos;t exist, or its address has changed.
            </div>
            <Link href="/" className="text-blue-700 underline hover:underline sm:no-underline">
                Back to home
            </Link>
        </div>
    );
};

export default NotFound;
