'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Flag, History } from 'lucide-react';
import { fetchJson } from '@/lib/fetchJson';
import type { ReportedUsersResponse } from '@/lib/models';
import { replaceUrl } from '@/lib/replaceUrl';
import LoadError from '@/app/components/LoadError';
import ViewToggle from '@/app/components/ViewToggle';
import ReportCard from './ReportCard';

type Filters = { view: 'open' | 'history'; sort: 'most' | 'oldest'; search: string; page: number };

const SEARCH_DELAY_MS = 300; // Waits until the admin stops typing

// Only includes values which aren't the default
function toQuery({ view, sort, search, page }: Filters): string {
    const params = new URLSearchParams();
    if (view !== 'open') params.set('view', view);
    if (sort !== 'most') params.set('sort', sort);
    if (search.trim() !== '') params.set('search', search.trim());
    if (page > 1) params.set('page', String(page));
    return params.toString();
}

const ARROW_CLASS =
    'rounded-md border-2 border-black bg-white p-1 hover:cursor-pointer hover:bg-orange-100 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white';

// Reported users, & those who had action taken against them before. A page at a time, as there may be many.
// Admin access is enforced by middleware (page) and by each API route (data)
const ReportList = () => {
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Saved in the URL, so they're kept after returning from a user
    const [filters, setFilters] = useState<Filters>(() => ({
        view: searchParams.get('view') === 'history' ? 'history' : 'open',
        sort: searchParams.get('sort') === 'oldest' ? 'oldest' : 'most',
        search: searchParams.get('search') ?? '',
        page: Math.max(parseInt(searchParams.get('page') ?? '') || 1, 1),
    }));
    function changeFilters(changes: Partial<Filters>) {
        const newFilters = { ...filters, page: 1, ...changes };
        setFilters(newFilters);
        const query = toQuery(newFilters);
        replaceUrl(query !== '' ? `${pathname}?${query}` : pathname);
    }

    const [result, setResult] = useState<ReportedUsersResponse | null>(null); // null until the first fetch completes
    const [error, setError] = useState('');
    const latestRequestId = useRef(0); // So an older, slower response can't overwrite a newer one

    const query = toQuery(filters);
    const loadUsers = useCallback(async () => {
        const requestId = ++latestRequestId.current;
        const { ok, data } = await fetchJson(`/api/reports/get?${query}`);
        if (requestId !== latestRequestId.current) return;
        setError(ok ? '' : (data.error ?? 'Something went wrong. Try again later.'));
        if (ok) setResult(data);
    }, [query]);

    const isFirstLoad = useRef(true);
    useEffect(() => {
        const timer = setTimeout(loadUsers, isFirstLoad.current ? 0 : SEARCH_DELAY_MS);
        isFirstLoad.current = false;
        return () => clearTimeout(timer);
    }, [loadUsers]);

    const { view, sort, search, page } = filters;
    const pageCount = result !== null ? Math.max(Math.ceil(result.total / result.perPage), 1) : 1;

    return (
        <div className="flex w-full flex-col items-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="text-xl font-semibold sm:text-2xl">Reports</h1>
            <Link
                href="/admin/exercises"
                className="mb-2 text-sm text-blue-700 underline hover:underline sm:no-underline"
            >
                Moderate exercises
            </Link>

            <ViewToggle
                label="View"
                options={[
                    { value: 'open', label: 'Open reports', icon: <Flag size={18} /> },
                    { value: 'history', label: 'Past decisions', icon: <History size={18} /> },
                ]}
                value={view}
                setValue={(view) => changeFilters({ view })}
            />

            <div className="mt-3 flex w-full flex-col gap-2 px-4 sm:flex-row">
                <input
                    type="text"
                    aria-label="Search users"
                    className="grow rounded-md border-2 border-black bg-white p-2 text-black"
                    placeholder={view === 'open' ? 'Search reported users' : 'Search every user'}
                    value={search}
                    onChange={(e) => changeFilters({ search: e.target.value })}
                />
                {view === 'open' && (
                    <select
                        aria-label="Sort users"
                        className="rounded-md border-2 border-black bg-white p-2 text-black hover:cursor-pointer"
                        value={sort}
                        onChange={(e) => changeFilters({ sort: e.target.value as Filters['sort'] })}
                    >
                        <option value="most">Most reports</option>
                        <option value="oldest">Oldest report</option>
                    </select>
                )}
            </div>

            <div className="mt-3 flex w-full flex-col gap-3 px-4">
                {error !== '' && <LoadError error={error} onRetry={loadUsers} />}
                {result === null
                    ? error === '' && <p className="text-lg font-semibold">Loading...</p>
                    : result.users.length === 0 && (
                          <p className="text-lg font-semibold">
                              {search.trim() !== ''
                                  ? 'No users match this search.'
                                  : view === 'open'
                                    ? 'No reports to handle.'
                                    : 'No past decisions yet.'}
                          </p>
                      )}
                {result?.users.map((user) => (
                    <ReportCard key={user.id} user={user} />
                ))}
            </div>

            {(pageCount > 1 || page > 1) && (
                <div className="mt-3 flex flex-row items-center gap-3">
                    <button
                        type="button"
                        aria-label="Previous page"
                        disabled={page <= 1}
                        className={ARROW_CLASS}
                        onClick={() => changeFilters({ page: Math.min(page - 1, pageCount) })}
                    >
                        <ChevronLeft />
                    </button>
                    <span>
                        Page {page} of {pageCount}
                    </span>
                    <button
                        type="button"
                        aria-label="Next page"
                        disabled={page >= pageCount}
                        className={ARROW_CLASS}
                        onClick={() => changeFilters({ page: page + 1 })}
                    >
                        <ChevronRight />
                    </button>
                </div>
            )}
        </div>
    );
};

export default ReportList;
