'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchJson } from '@/lib/fetchJson';
import type { AdminReport } from '@/lib/models';
import LoadError from '@/app/components/LoadError';
import ReportCard from './ReportCard';

// Reports from users which haven't been handled, oldest first.
// Admin access is enforced by middleware (page) and by each API route (data)
const ReportList = () => {
    const [reports, setReports] = useState<AdminReport[] | null>(null); // null until they load
    const [total, setTotal] = useState(0); // Includes those past the limit of '/api/reports/get'
    const [fetchError, setFetchError] = useState('');
    const [actionOutput, setActionOutput] = useState(''); // Displayed here, as a handled report's card is removed

    const loadReports = useCallback(async () => {
        const { ok, data } = await fetchJson('/api/reports/get');
        if (!ok) {
            setFetchError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        setFetchError('');
        setReports(data.reports);
        setTotal(data.total);
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadReports();
    }, [loadReports]);

    // Loads them again, as handling a report can change others (e.g. they're about the same user)
    function handleResolved(deletedIds: string[], message: string) {
        setReports((current) => current?.filter((report) => !deletedIds.includes(report.id)) ?? null);
        setTotal((current) => Math.max(current - deletedIds.length, 0));
        const others = deletedIds.length - 1;
        setActionOutput(
            others > 0
                ? `${message} ${others} other ${others === 1 ? 'report' : 'reports'} about it also closed.`
                : message,
        );
        loadReports();
    }

    return (
        <div className="flex w-full flex-col items-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="text-xl font-semibold sm:text-2xl">Reports{reports !== null && ` (${total})`}</h1>
            <Link
                href="/admin/exercises"
                className="mb-2 text-sm text-blue-700 underline hover:underline sm:no-underline"
            >
                Moderate exercises
            </Link>

            <p role="status" className="text-sm text-green-800">
                {actionOutput}
            </p>

            <div className="mt-2 flex w-full flex-col gap-3 px-4">
                {fetchError !== '' && <LoadError error={fetchError} onRetry={loadReports} />}
                {reports === null
                    ? fetchError === '' && <p className="text-lg font-semibold">Loading reports...</p>
                    : reports.length === 0 && <p className="text-lg font-semibold">No reports to handle.</p>}
                {reports?.map((report) => (
                    <ReportCard key={report.id} report={report} onResolved={handleResolved} />
                ))}
                {reports !== null && total > reports.length && (
                    <p className="text-sm text-stone-600">
                        Showing the oldest {reports.length}. The rest appear as you handle these.
                    </p>
                )}
            </div>
        </div>
    );
};

export default ReportList;
