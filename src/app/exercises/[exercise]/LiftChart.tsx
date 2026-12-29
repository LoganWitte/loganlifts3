'use client';

import { useMemo } from 'react';
import type { Lift } from '@/lib/models';
import LiftNote from '@/app/components/LiftNote';
import TimeChart, { type TimeChartPoint } from '@/app/components/TimeChart';
import { formatWeight, toDisplayWeight } from './liftDisplay';

interface LiftChartProps {
    lifts: Lift[]; // Oldest first, with at least one lift
    weightCoefficient: number | null;
    useKgs: boolean;
    heldDay: number | null; // Start of the day selected by the user, or null for the latest
    onHold: (day: number, lift: Lift) => void;
}

// The user's progress for an exercise: the highest estimated 1RM of each day, so warm-up sets don't affect it
const LiftChart = ({ lifts, weightCoefficient, useKgs, heldDay, onHold }: LiftChartProps) => {
    const bestByDay = useMemo(() => {
        const bestByDay = new Map<number, Lift>(); // Keyed by the start of the day, in the user's time zone
        for (const lift of lifts) {
            const day = new Date(lift.time).setHours(0, 0, 0, 0);
            const best = bestByDay.get(day);
            if (best === undefined || lift.oneRepMax > best.oneRepMax) bestByDay.set(day, lift);
        }
        return bestByDay;
    }, [lifts]);

    const points = useMemo(
        () =>
            [...bestByDay].map(([time, lift]): TimeChartPoint => ({
                time,
                value: toDisplayWeight(lift.oneRepMax, useKgs),
                label: formatWeight(lift.oneRepMax, useKgs),
                detail: `${weightCoefficient === null ? '' : 'Equivalent to '}${formatWeight(lift.weight, useKgs)} × ${lift.reps}`,
                note:
                    lift.note !== null ? (
                        <LiftNote note={lift.note} visibility={lift.notePublic ? 'Public' : 'Private'} />
                    ) : undefined,
            })),
        [bestByDay, weightCoefficient, useKgs],
    );

    return (
        <div className="w-full border-2 border-black p-2">
            <TimeChart
                points={points}
                unit={useKgs ? 'kg' : 'lb'}
                name="Best estimated 1RM each day"
                heldTime={heldDay}
                onHold={({ time }) => onHold(time, bestByDay.get(time)!)}
            />
            {points.length === 1 && (
                <p className="py-1 text-center text-sm text-stone-600">
                    Log this exercise on another day to see your progress.
                </p>
            )}
        </div>
    );
};

export default LiftChart;
