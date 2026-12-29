'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ChartLine, List, Trash2 } from 'lucide-react';
import ActionButton from '@/app/components/ActionButton';
import LoadError from '@/app/components/LoadError';
import TimeChart from '@/app/components/TimeChart';
import ViewToggle from '@/app/components/ViewToggle';
import { fetchJson } from '@/lib/fetchJson';
import { poundsToKgs } from '@/lib/formulas';
import type { BodyWeightHistoryResponse } from '@/lib/models';

// The last body weight recorded on a day
type DayWeight = {
    day: number; // Start of the day in the user's time zone, in milliseconds
    weight: number; // Pounds
    fromLift: boolean;
    entryIds: string[]; // Every entry set from '/account' that day, so deleting the last doesn't reveal an earlier one
};

// Combines entries & weights saved with lifts into one per day, oldest first
function groupByDay({ entries, liftWeights }: BodyWeightHistoryResponse): DayWeight[] {
    const all = [
        ...entries.map((entry) => ({ ...entry, time: new Date(entry.time).getTime() })),
        ...liftWeights.map(({ weight, time }) => ({ id: null, weight, time: new Date(time).getTime() })),
    ].sort((a, b) => a.time - b.time);

    const days = new Map<number, DayWeight>();
    for (const { id, weight, time } of all) {
        const day = new Date(time).setHours(0, 0, 0, 0);
        const entryIds = days.get(day)?.entryIds ?? [];
        days.set(day, { day, weight, fromLift: id === null, entryIds: id === null ? entryIds : [...entryIds, id] });
    }
    return [...days.values()];
}

function formatDay(day: number): string {
    return new Date(day).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

// Days displayed at first, & added by each press of 'Show more'
const DAYS_SHOWN = 30;

interface BodyWeightHistoryProps {
    useKgs: boolean;
    refreshKey: number; // Changing this loads the history again, e.g. after a new body weight is set
}

// Collapsible history of the user's body weight, as a list or a chart. Nothing is loaded until it's opened.
const BodyWeightHistory = ({ useKgs, refreshKey }: BodyWeightHistoryProps) => {
    const [expanded, setExpanded] = useState(false);
    const [view, setView] = useState<'list' | 'chart'>('list');
    const [heldDay, setHeldDay] = useState<number | null>(null); // Day selected in the chart
    const [shownCount, setShownCount] = useState(DAYS_SHOWN);

    const [history, setHistory] = useState<BodyWeightHistoryResponse | null>(null); // null until loaded
    const [error, setError] = useState('');
    const [deletingDay, setDeletingDay] = useState<number | null>(null);
    const [deleteError, setDeleteError] = useState('');

    const load = useCallback(async () => {
        const { ok, data } = await fetchJson('/api/account/bodyweight/history');
        if (!ok) {
            setError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        setError('');
        setHistory(data as BodyWeightHistoryResponse);
    }, []);

    useEffect(() => {
        if (!expanded) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [expanded, refreshKey, load]);

    const days = useMemo(() => (history === null ? [] : groupByDay(history)), [history]);
    const formatBodyWeight = (pounds: number) => (useKgs ? `${poundsToKgs(pounds)} kg` : `${pounds} lbs`);

    async function handleDelete({ day, weight, entryIds }: DayWeight) {
        const confirmed = window.confirm(
            `Are you sure you would like to delete ${formatBodyWeight(weight)} (${formatDay(day)}) from your history? This action is permanent. Your current body weight won't change.`,
        );
        if (!confirmed) return;

        setDeletingDay(day);
        setDeleteError('');
        const { ok, data } = await fetchJson('/api/account/bodyweight/history/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: entryIds }),
        });
        setDeletingDay(null);

        if (!ok) {
            setDeleteError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        setHistory(
            (current) =>
                current && { ...current, entries: current.entries.filter((entry) => !entryIds.includes(entry.id)) },
        );
    }

    return (
        <div className="mb-2 flex w-full flex-col items-center px-4 sm:w-[80%]">
            <h3>
                <button
                    type="button"
                    aria-expanded={expanded}
                    className="flex items-center rounded-md px-2 py-1 font-semibold hover:cursor-pointer hover:bg-stone-300 sm:text-lg"
                    onClick={() => setExpanded(!expanded)}
                >
                    Body weight history
                    <ArrowDown
                        className={`ml-1 transition-[rotate] duration-300 ease-in-out ${expanded && '-rotate-180'}`}
                    />
                </button>
            </h3>

            {expanded && (
                <div className="mt-1 flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                    {history === null ? (
                        error !== '' ? (
                            <LoadError error={error} onRetry={load} />
                        ) : (
                            <p className="py-2 text-sm text-stone-600">Loading history...</p>
                        )
                    ) : days.length === 0 ? (
                        <p className="py-2 text-center text-sm text-stone-600">No body weights recorded yet.</p>
                    ) : (
                        <>
                            <ViewToggle
                                label="View history as"
                                options={[
                                    { value: 'list', label: 'List', icon: <List size={18} /> },
                                    { value: 'chart', label: 'Chart', icon: <ChartLine size={18} /> },
                                ]}
                                value={view}
                                setValue={setView}
                            />
                            <p className="my-2 text-center text-sm text-stone-600">
                                The last body weight you recorded each day, here or with a lift. Only you can see this.
                            </p>

                            {view === 'chart' ? (
                                <TimeChart
                                    points={days.map(({ day, weight }) => ({
                                        time: day,
                                        value: useKgs ? poundsToKgs(weight) : weight,
                                        label: formatBodyWeight(weight),
                                    }))}
                                    unit={useKgs ? 'kg' : 'lb'}
                                    name="Body weight each day"
                                    heldTime={heldDay}
                                    onHold={({ time }) => setHeldDay(time)}
                                />
                            ) : (
                                <ul className="max-h-80 w-full overflow-y-auto" tabIndex={0} aria-label="Body weights">
                                    {[...days]
                                        .reverse()
                                        .slice(0, shownCount)
                                        .map((dayWeight) => (
                                            <li
                                                key={dayWeight.day}
                                                className="flex min-h-11 flex-row items-center justify-between gap-2 border-b border-stone-300 py-1 pr-1 text-left last:border-b-0"
                                            >
                                                <span className="flex flex-col">
                                                    <span className="font-semibold">
                                                        {formatBodyWeight(dayWeight.weight)}
                                                    </span>
                                                    <span className="text-xs text-stone-600">
                                                        {formatDay(dayWeight.day)}
                                                        {dayWeight.fromLift && ', from a lift'}
                                                    </span>
                                                </span>
                                                {/* Those from lifts are changed by editing the lift */}
                                                {!dayWeight.fromLift && (
                                                    <ActionButton
                                                        small
                                                        label="Delete"
                                                        icon={<Trash2 size={16} />}
                                                        disabled={deletingDay !== null}
                                                        loading={deletingDay === dayWeight.day}
                                                        onClick={() => handleDelete(dayWeight)}
                                                    />
                                                )}
                                            </li>
                                        ))}
                                    {days.length > shownCount && (
                                        <li className="flex justify-center py-1">
                                            <button
                                                type="button"
                                                className="text-sm text-blue-700 underline hover:cursor-pointer hover:underline sm:no-underline"
                                                onClick={() => setShownCount(shownCount + DAYS_SHOWN)}
                                            >
                                                Show more ({days.length - shownCount} older)
                                            </button>
                                        </li>
                                    )}
                                </ul>
                            )}

                            {deleteError !== '' && (
                                <p role="alert" className="mt-1 text-sm text-red-700">
                                    {deleteError}
                                </p>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default BodyWeightHistory;
