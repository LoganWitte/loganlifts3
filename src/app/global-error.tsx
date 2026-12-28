'use client';

import { useEffect } from 'react';
import './globals.css';

// Displayed if something outside of the page itself crashed (e.g. the navbar). Replaces the root layout, so it must
// include its own <html> & <body>.
const GlobalError = ({ error, retry }: { error: unknown; retry: () => void }) => {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <html lang="en">
            <body className="flex min-h-screen flex-col items-center bg-stone-400 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] font-sans">
                <title>Something went wrong | LoganLifts</title>
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">
                        Something went wrong
                    </h1>
                    <div className="mx-4 mb-2 flex flex-row justify-center sm:text-lg">
                        This page ran into a problem. Try again, or come back later.
                    </div>
                    <button
                        type="button"
                        className="mb-2 rounded-md border-2 border-black bg-orange-500 p-2 px-6 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:text-lg"
                        onClick={() => retry()}
                    >
                        Try again
                    </button>
                </div>
            </body>
        </html>
    );
};

export default GlobalError;
