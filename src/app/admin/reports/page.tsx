import type { Metadata } from 'next';
import { Suspense } from 'react';
import ReportList from './ReportList';

export const metadata: Metadata = { title: 'Reports' };

// 'ReportList' uses 'useSearchParams', so it must be wrapped in Suspense
// Admin access to this page is enforced by middleware
export default function AdminReportsPage() {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                </div>
            }
        >
            <ReportList />
        </Suspense>
    );
}
