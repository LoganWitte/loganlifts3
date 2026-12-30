'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { fetchJson } from '@/lib/fetchJson';
import type { Machine } from '@/lib/models';

// Stores the user's machines, as their names are displayed beside lifts on several pages. Lifts only have a machine's id, so
// renaming or deleting one changes every lift at once.
// - Nothing is fetched until a page which needs them is visited ('useRefreshMachines').
// - Belongs to the signed-in user, so it's ignored once someone else signs in.
// Must be placed inside <SessionProvider>, as it uses 'useSession'.

type Result = { error?: string; machine?: Machine }; // 'error' is undefined if it succeeded

type MachineContextValue = {
    machines: Machine[] | null; // By name. null until they load.
    error: string; // Error from the most recent fetch, or ""
    refreshMachines: () => void;
    addMachine: (name: string) => Promise<Result>;
    renameMachine: (id: string, name: string) => Promise<Result>;
    deleteMachine: (id: string) => Promise<Result>;
};

const MachineContext = createContext<MachineContextValue | null>(null);

const sortByName = (machines: Machine[]) => [...machines].sort((a, b) => a.name.localeCompare(b.name));

export const MachineProvider = ({ children }: { children: ReactNode }) => {
    const { data, status } = useSession();
    // The signed-in user's email, or null when signed out / while the session loads
    const viewer = status === 'authenticated' ? (data?.user?.email ?? null) : null;

    const [stored, setStored] = useState<{ viewer: string; machines: Machine[] } | null>(null);
    const [error, setError] = useState('');
    const latestRequestId = useRef(0); // Changes also use this, as a fetch in progress may not include them

    const refreshMachines = useCallback(async () => {
        if (viewer === null) return;
        const requestId = ++latestRequestId.current;
        const { ok, data } = await fetchJson('/api/machines/get');
        if (requestId !== latestRequestId.current) return;
        setError(ok ? '' : (data.error ?? 'Something went wrong. Try again later.'));
        if (ok) setStored({ viewer, machines: data.machines });
    }, [viewer]);

    // Sends a change, then applies it to the stored list
    const sendChange = useCallback(
        async (url: string, body: object, change: (machines: Machine[], machine: Machine) => Machine[]) => {
            const { ok, data } = await fetchJson(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            if (!ok) return { error: data.error ?? 'Something went wrong. Try again later.' };
            latestRequestId.current++;
            setStored((current) =>
                current !== null && current.viewer === viewer
                    ? { ...current, machines: sortByName(change(current.machines, data.machine)) }
                    : current,
            );
            return { machine: data.machine as Machine | undefined };
        },
        [viewer],
    );
    const addMachine = useCallback(
        (name: string) => sendChange('/api/machines/create', { name }, (machines, added) => [...machines, added]),
        [sendChange],
    );
    const renameMachine = useCallback(
        (id: string, name: string) =>
            sendChange('/api/machines/update', { id, name }, (machines, renamed) =>
                machines.map((machine) => (machine.id === id ? renamed : machine)),
            ),
        [sendChange],
    );
    const deleteMachine = useCallback(
        (id: string) =>
            sendChange('/api/machines/delete', { id }, (machines) => machines.filter((machine) => machine.id !== id)),
        [sendChange],
    );

    const machines = stored !== null && stored.viewer === viewer ? stored.machines : null;
    const value = useMemo(
        () => ({ machines, error, refreshMachines, addMachine, renameMachine, deleteMachine }),
        [machines, error, refreshMachines, addMachine, renameMachine, deleteMachine],
    );

    return <MachineContext.Provider value={value}>{children}</MachineContext.Provider>;
};

export function useMachines() {
    const context = useContext(MachineContext);
    if (context === null) {
        throw new Error('useMachines must be used within a MachineProvider');
    }
    return context;
}

// Loads the machines each time a page which uses them is visited, displaying the previous ones meanwhile.
// 'needed' is false if it doesn't use them after all, e.g. for a barbell exercise.
export function useRefreshMachines(needed: boolean) {
    const { refreshMachines } = useMachines();
    useEffect(() => {
        if (needed) refreshMachines();
    }, [needed, refreshMachines]);
}
