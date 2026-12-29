// Display helpers for lifts, used by '/exercises/[exercise]', '/lifts' & the home page. All weights are stored & passed
// around in pounds, then converted only for display, matching '/calculator'.

import { poundsToKgs } from '@/lib/formulas';
import type { MyLift } from '@/lib/models';

// A weight (stored in pounds) in the displayed unit, rounded to 2 places
export function toDisplayWeight(pounds: number, useKgs: boolean): number {
    return useKgs ? poundsToKgs(pounds) : Math.round(pounds * 100) / 100;
}

// e.g. "135.00lb" / "61.23kg", matching '/calculator'
export function formatWeight(pounds: number, useKgs: boolean): string {
    return `${toDisplayWeight(pounds, useKgs).toFixed(2)}${useKgs ? 'kg' : 'lb'}`;
}

export function formatLiftTime(time: string): string {
    return new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

// e.g. "Today", "Yesterday", or "Tue, Dec 29, 2026"
export function formatDay(date: Date): string {
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

// e.g. "135.00lb × 5", or for bodyweight exercises, "Body weight + 25.00lb × 5"
export function formatSet(lift: MyLift, useKgs: boolean): string {
    if (lift.exercise.weightCoefficient === null) return `${formatWeight(lift.weight, useKgs)} × ${lift.reps}`;
    return `Body weight${lift.addedWeight !== null ? ` + ${formatWeight(lift.addedWeight, useKgs)}` : ''} × ${lift.reps}`;
}
