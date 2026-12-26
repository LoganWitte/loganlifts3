import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminExerciseBrowser from './AdminExerciseBrowser';

export const metadata: Metadata = { title: 'Moderate exercises' };

// 'AdminExerciseBrowser' uses 'useSearchParams', so it must be wrapped in Suspense
// Admin access to this page is enforced by middleware
export default function AdminExercisesPage() {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                </div>
            }
        >
            <AdminExerciseBrowser />
        </Suspense>
    );
}
