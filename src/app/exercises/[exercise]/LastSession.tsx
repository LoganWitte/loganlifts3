'use client';

import { useMemo } from 'react';
import { usesMachine } from '@/lib/liftChecks';
import type { Category, Lift } from '@/lib/models';
import { formatDay, toDisplayWeight } from './liftDisplay';

const MAX_SETS = 8; // Any more are only counted, so this stays short

interface LastSessionProps {
    lifts: Lift[]; // The user's lifts for this exercise (with the machine & ratio chosen), oldest first
    weightCoefficient: number | null;
    category: Category;
    useKgs: boolean;
}

// e.g. "185lb × 5", or for bodyweight exercises, "+25lb × 5" or "Body weight × 5"
function formatShortSet(lift: Lift, weightCoefficient: number | null, useKgs: boolean): string {
    const format = (pounds: number) => `${toDisplayWeight(pounds, useKgs)}${useKgs ? 'kg' : 'lb'}`;
    if (weightCoefficient === null) return `${format(lift.weight)} × ${lift.reps}`;
    return `${lift.addedWeight !== null ? `+${format(lift.addedWeight)}` : 'Body weight'} × ${lift.reps}`;
}

// The user's sets from the last day they did this exercise before today, to compare with while logging today's
const LastSession = ({ lifts, weightCoefficient, category, useKgs }: LastSessionProps) => {
    const session = useMemo(() => {
        const today = new Date().toDateString();
        const getDay = (lift: Lift) => new Date(lift.time).toDateString();
        const last = lifts.findLast((lift) => getDay(lift) !== today);
        return last === undefined ? [] : lifts.filter((lift) => getDay(lift) === getDay(last));
    }, [lifts]);
    if (session.length === 0) {
        // Only if there are none at all, as they may have started with it today
        if (!usesMachine(category) || lifts.length > 0) return null;
        return (
            <p className="mb-2 w-0 min-w-full text-center text-sm">
                <span className="font-semibold">Last time</span>: none with this setup yet
            </p>
        );
    }

    const hiddenCount = session.length - MAX_SETS;
    return (
        <p className="mb-2 w-0 min-w-full text-center text-sm">
            <span className="font-semibold">Last time</span> ({formatDay(new Date(session[0].time))}):{' '}
            {session
                .slice(0, MAX_SETS)
                .map((lift) => formatShortSet(lift, weightCoefficient, useKgs))
                .join(', ')}
            {hiddenCount > 0 && `, and ${hiddenCount} more`}
        </p>
    );
};

export default LastSession;
