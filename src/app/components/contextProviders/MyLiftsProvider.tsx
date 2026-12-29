'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import type { MyLift, MyLiftsResponse } from '@/lib/models';

// Stores the signed-in user's lifts for every exercise (from '/api/lifts/all'), so returning to '/lifts' shows them
// immediately while they refresh. Lifts for a single exercise are stored in 'LiftProvider' instead.
// - Nothing is fetched until '/lifts' calls 'refreshMyLifts' when visited.
// - Lifts are stored with their user, and ignored if someone else signs in (or while signed out).
// Must be placed inside <SessionProvider>, as it uses 'useSession'.

type MyLifts = {
    viewer: string; // Email of the user they belong to
    lifts: MyLift[]; // Newest first
    hasMore: boolean; // Whether there are older lifts to load
    prs: MyLift[]; // Best lift for each exercise, sorted by exercise name
    total: number;
};

type MyLiftsContextValue = {
    myLifts: MyLifts | null; // null until the first fetch completes
    isLoading: boolean; // Whether a fetch is in progress
    error: string; // Error from the most recent fetch, or ""
    refreshMyLifts: () => void;
    loadOlderLifts: () => void;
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
        load(query, ({ lifts, hasMore, prs, total }) => ({
            viewer,
            lifts,
            hasMore,
            prs: prs ?? [],
            total: total ?? lifts.length,
        }));
    }, [viewer, load]);

    const loadOlderLifts = useCallback(() => {
        const current = latest.current;
        const last = current?.lifts.at(-1);
        if (current === null || current.viewer !== viewer || last === undefined) return;
        const query = new URLSearchParams({ beforeTime: last.time, beforeId: last.id });
        load(query.toString(), ({ lifts, hasMore }) => ({ ...current, lifts: [...current.lifts, ...lifts], hasMore }));
    }, [viewer, load]);

    const value = useMemo(
        () => ({ myLifts, isLoading, error, refreshMyLifts, loadOlderLifts }),
        [myLifts, isLoading, error, refreshMyLifts, loadOlderLifts],
    );

    return <MyLiftsContext.Provider value={value}>{children}</MyLiftsContext.Provider>;
};

export function useMyLiftsContext(): MyLiftsContextValue {
    const context = useContext(MyLiftsContext);
    if (context === null) {
        throw new Error('useMyLiftsContext must be used within <MyLiftsProvider>.');
    }
    return context;
}
