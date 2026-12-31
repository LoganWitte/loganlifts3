'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import type { MyLift, MyLiftsResponse, RecentLiftsResponse } from '@/lib/models';

// Stores the signed-in user's lifts for every exercise (from '/api/lifts/all'), so returning to '/lifts' shows them
// immediately while they refresh. Also stores those for its calendar (a month at a time) & the home page. Lifts for a single
// exercise are stored in 'LiftProvider' instead.
// - Nothing is fetched until a page asks for it when visited (e.g. '/lifts' calls 'refreshMyLifts').
// - Lifts are stored with their user, and ignored if someone else signs in (or while signed out).
// Must be placed inside <SessionProvider>, as it uses 'useSession'.

type MyLifts = {
    viewer: string; // Email of the user they belong to
    lifts: MyLift[]; // Newest first
    hasMore: boolean; // Whether there are older lifts to load
    prs: MyLift[]; // Best lift for each exercise, sorted by exercise name
    heaviest: MyLift[]; // Like 'prs', but the heaviest regardless of reps
    total: number;
    firstTime: string | null; // Time of the oldest lift
};

// A month's lifts, or the last lift for each recent exercise
type LiftList = {
    lifts: MyLift[] | null; // Newest first. null until the first fetch completes.
    error: string; // Error from the most recent fetch, or ""
};

const EMPTY_LIFT_LIST: LiftList = { lifts: null, error: '' };
const RECENT_KEY = 'recent';

type MyLiftsContextValue = {
    myLifts: MyLifts | null; // null until the first fetch completes
    isLoading: boolean; // Whether a fetch is in progress
    error: string; // Error from the most recent fetch, or ""
    refreshMyLifts: () => void;
    loadOlderLifts: () => void;
    // Local updates after editing, deleting, or restoring a lift, so pages don't display stale data
    upsertMyLift: (lift: MyLift) => void;
    removeMyLift: (id: string) => void;
    // Months are in the user's time zone, starting from 0 like 'Date'
    getMonthLifts: (year: number, month: number) => LiftList;
    refreshMonthLifts: (year: number, month: number) => void;
    recentLifts: MyLift[] | null; // Last lift for each recent exercise, newest first
    recentLiftsError: string; // Like 'error'
    refreshRecentLifts: () => void;
};

const MAX_REFRESHED = 500; // Matches '/api/lifts/all'

const MyLiftsContext = createContext<MyLiftsContextValue | null>(null);

export const MyLiftsProvider = ({ children }: { children: ReactNode }) => {
    const { data, status } = useSession();
    const viewer = status === 'authenticated' ? (data?.user?.email ?? null) : null;

    const [stored, setStored] = useState<MyLifts | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const myLifts = stored !== null && stored.viewer === viewer ? stored : null;

    // Read by the functions below, so they don't change (& refresh again) each time lifts load
    const latest = useRef<MyLifts | null>(null);

    // Only the most recent fetch may update state, so an older, slower response can't overwrite a newer one
    const latestRequestId = useRef(0);

    // Fetches lifts, then stores the result of 'merge'
    const load = useCallback(async (query: string, merge: (response: MyLiftsResponse) => MyLifts) => {
        const requestId = ++latestRequestId.current;
        setIsLoading(true);
        setError('');

        try {
            const result = await fetch(`/api/lifts/all?${query}`);
            const data = await result.json();
            if (requestId !== latestRequestId.current) return;

            if (!result.ok) {
                setError(data.error ?? 'Something went wrong. Try again later.');
            } else {
                latest.current = merge(data);
                setStored(latest.current);
            }
        } catch {
            if (requestId !== latestRequestId.current) return;
            setError('Server failed to respond. Confirm internet connection or try again later.');
        }

        setIsLoading(false);
    }, []);

    // Includes any older lifts already loaded, so the page doesn't get shorter
    const refreshMyLifts = useCallback(() => {
        if (viewer === null) return;
        const loaded = latest.current?.viewer === viewer ? latest.current.lifts.length : 0;
        const query = loaded > 50 ? `limit=${Math.min(loaded, MAX_REFRESHED)}` : '';
        load(query, ({ lifts, hasMore, prs, heaviest, total, firstTime }) => ({
            viewer,
            lifts,
            hasMore,
            prs: prs ?? [],
            heaviest: heaviest ?? [],
            total: total ?? lifts.length,
            firstTime: firstTime ?? null,
        }));
    }, [viewer, load]);

    const loadOlderLifts = useCallback(() => {
        const current = latest.current;
        const last = current?.lifts.at(-1);
        if (current === null || current.viewer !== viewer || last === undefined) return;
        const query = new URLSearchParams({ beforeTime: last.time, beforeId: last.id });
        load(query.toString(), ({ lifts, hasMore }) => ({ ...current, lifts: [...current.lifts, ...lifts], hasMore }));
    }, [viewer, load]);

    // Keyed by 'RECENT_KEY' or month, & ignored once someone else signs in
    const [lists, setLists] = useState<{ viewer: string | null; entries: Record<string, LiftList> }>({
        viewer: null,
        entries: {},
    });
    const latestListIds = useRef<Record<string, number>>({}); // Like 'latestRequestId', but for each list

    // Fetches a list, keeping its previous lifts if it fails
    const refreshList = useCallback(
        async (key: string, url: string) => {
            if (viewer === null) return;
            const requestId = (latestListIds.current[key] ?? 0) + 1;
            latestListIds.current[key] = requestId;

            const update = (change: Partial<LiftList>) =>
                setLists((current) => {
                    const entries = current.viewer === viewer ? current.entries : {};
                    return {
                        viewer,
                        entries: { ...entries, [key]: { ...(entries[key] ?? EMPTY_LIFT_LIST), ...change } },
                    };
                });
            update({ error: '' });

            let change: Partial<LiftList>;
            try {
                const result = await fetch(url);
                const data = await result.json();
                change = result.ok
                    ? { lifts: (data as MyLiftsResponse | RecentLiftsResponse).lifts }
                    : { error: data.error ?? 'Something went wrong. Try again later.' };
            } catch {
                change = { error: 'Server failed to respond. Confirm internet connection or try again later.' };
            }
            if (requestId === latestListIds.current[key]) update(change);
        },
        [viewer],
    );

    const entries = lists.viewer === viewer ? lists.entries : null;
    const recentLifts = entries?.[RECENT_KEY]?.lifts ?? null;
    const recentLiftsError = entries?.[RECENT_KEY]?.error ?? '';
    const refreshRecentLifts = useCallback(() => refreshList(RECENT_KEY, '/api/lifts/recent'), [refreshList]);

    const getMonthLifts = useCallback(
        (year: number, month: number) => entries?.[`${year}-${month}`] ?? EMPTY_LIFT_LIST,
        [entries],
    );
    const refreshMonthLifts = useCallback(
        (year: number, month: number) => {
            const query = new URLSearchParams({
                from: new Date(year, month, 1).toISOString(),
                to: new Date(year, month + 1, 1).toISOString(),
            });
            refreshList(`${year}-${month}`, `/api/lifts/all?${query}`);
        },
        [refreshList],
    );

    // Replaces or removes a lift everywhere it's stored. 'lift' is null if it was deleted.
    const changeLift = useCallback(
        (id: string, lift: MyLift | null) => {
            const current = latest.current;
            if (current === null || current.viewer !== viewer) return;

            const others = current.lifts.filter((other) => other.id !== id);
            const oldest = others.at(-1);
            // Left out if it's now older than those loaded, as it'll be loaded with the lifts around it
            const isLoaded =
                lift !== null && (!current.hasMore || (oldest !== undefined && compareLifts(lift, oldest) < 0));
            const lifts = isLoaded ? [...others, lift].sort(compareLifts) : others;
            latest.current = { ...current, lifts };
            setStored(latest.current);

            // Its old month & new month. Others don't contain it.
            setLists((current) => {
                if (current.viewer !== viewer) return current;
                const entries = { ...current.entries };
                delete entries[RECENT_KEY]; // Loaded again on the home page
                for (const [key, list] of Object.entries(entries)) {
                    if (list.lifts === null) continue;
                    const others = list.lifts.filter((other) => other.id !== id);
                    const isInMonth = lift !== null && key === getMonthKey(new Date(lift.time));
                    entries[key] = { ...list, lifts: isInMonth ? [...others, lift].sort(compareLifts) : others };
                }
                return { viewer, entries };
            });

            if (lifts.length === 0) {
                refreshMyLifts();
                return;
            }
            // The user's PRs & total may have changed too. The lifts themselves aren't needed again.
            load('limit=1', ({ prs, heaviest, total, firstTime }) => ({
                ...latest.current!,
                prs: prs ?? [],
                heaviest: heaviest ?? [],
                total: total ?? lifts.length,
                firstTime: firstTime ?? null,
            }));
        },
        [viewer, load, refreshMyLifts],
    );
    const upsertMyLift = useCallback((lift: MyLift) => changeLift(lift.id, lift), [changeLift]);
    const removeMyLift = useCallback((id: string) => changeLift(id, null), [changeLift]);

    const value = useMemo(
        () => ({
            myLifts,
            isLoading,
            error,
            refreshMyLifts,
            loadOlderLifts,
            upsertMyLift,
            removeMyLift,
            getMonthLifts,
            refreshMonthLifts,
            recentLifts,
            recentLiftsError,
            refreshRecentLifts,
        }),
        [
            myLifts,
            isLoading,
            error,
            refreshMyLifts,
            loadOlderLifts,
            upsertMyLift,
            removeMyLift,
            getMonthLifts,
            refreshMonthLifts,
            recentLifts,
            recentLiftsError,
            refreshRecentLifts,
        ],
    );

    return <MyLiftsContext.Provider value={value}>{children}</MyLiftsContext.Provider>;
};

// Newest first, matching '/api/lifts/all'
function compareLifts(a: MyLift, b: MyLift): number {
    return new Date(b.time).getTime() - new Date(a.time).getTime() || (a.id < b.id ? 1 : -1);
}

function getMonthKey(date: Date): string {
    return `${date.getFullYear()}-${date.getMonth()}`;
}

export function useMyLiftsContext(): MyLiftsContextValue {
    const context = useContext(MyLiftsContext);
    if (context === null) {
        throw new Error('useMyLiftsContext must be used within <MyLiftsProvider>.');
    }
    return context;
}
