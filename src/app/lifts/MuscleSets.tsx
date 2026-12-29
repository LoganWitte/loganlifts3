'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { VALID_BODY_PARTS } from '@/lib/exerciseChecks';
import { getFirstWeekday } from '@/lib/firstWeekday';
import type { bodyPart, MuscleLiftsResponse } from '@/lib/models';
import LoadError from '@/app/components/LoadError';
import { ARROW_CLASS } from './arrowClass';

const WEEKS_SHOWN = 12; // At most what '/api/lifts/muscles' allows
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const BAR_COLOR = 'bg-orange-700'; // Matches 'TimeChart', as the navbar's orange is too light on white

// Sets in a week, in total & for each muscle
type WeekSets = { total: number; muscles: Map<bodyPart, number> };

// The start of a week in the user's time zone. 'weeksAgo' is 0 for the current week.
function getWeekStart(weeksAgo: number): Date {
    const today = new Date();
    const daysSinceStart = (today.getDay() - getFirstWeekday() + 7) % 7;
    return new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysSinceStart - weeksAgo * 7);
}

function formatDate(date: Date): string {
    const showYear = date.getFullYear() !== new Date().getFullYear();
    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        ...(showYear ? { year: 'numeric' } : {}),
    });
}

function countSets(count: number): string {
    return `${count} ${count === 1 ? 'set' : 'sets'}`;
}

// Weekly sets for each muscle. Choosing a week displays its sets, & choosing a muscle displays its sets each week.
const MuscleSets = ({ firstTime }: { firstTime: string | null }) => {
    const { status } = useSession();

    // 0 is the latest weeks, 1 is those before them, etc. until the user's first lift
    const [page, setPage] = useState(0);
    const latestStart = getWeekStart(0).getTime();
    const weeksSinceFirst =
        firstTime === null ? 0 : Math.max(Math.ceil((latestStart - new Date(firstTime).getTime()) / WEEK_MS), 0);
    const lastPage = Math.floor(weeksSinceFirst / WEEKS_SHOWN);

    // Oldest first, ending with the start of the week after. Changes when a new week starts.
    const weekStarts = useMemo(
        () => Array.from({ length: WEEKS_SHOWN + 1 }, (_, i) => getWeekStart((page + 1) * WEEKS_SHOWN - 1 - i)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [page, latestStart],
    );

    const [loaded, setLoaded] = useState<{ page: number; lifts: MuscleLiftsResponse['lifts'] } | null>(null);
    const [error, setError] = useState('');
    const latestRequestId = useRef(0); // So an older, slower response can't overwrite a newer one

    const loadLifts = useCallback(async () => {
        const requestId = ++latestRequestId.current;
        setError('');
        let newError = '';
        try {
            const query = new URLSearchParams({
                from: weekStarts[0].toISOString(),
                to: weekStarts[WEEKS_SHOWN].toISOString(),
            });
            const result = await fetch(`/api/lifts/muscles?${query}`);
            const data = await result.json();
            if (requestId !== latestRequestId.current) return;
            if (result.ok) setLoaded({ page, lifts: data.lifts });
            else newError = data.error ?? 'Something went wrong. Try again later.';
        } catch {
            newError = 'Server failed to respond. Confirm internet connection or try again later.';
        }
        if (requestId === latestRequestId.current) setError(newError);
    }, [page, weekStarts]);

    useEffect(() => {
        if (status !== 'authenticated') return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadLifts();
    }, [status, loadLifts]);

    const lifts = loaded !== null && loaded.page === page ? loaded.lifts : null;
    const weeks = useMemo(() => {
        const weeks = Array.from({ length: WEEKS_SHOWN }, (): WeekSets => ({ total: 0, muscles: new Map() }));
        for (const lift of lifts ?? []) {
            const time = new Date(lift.time).getTime();
            const week = weeks[weekStarts.findLastIndex((start) => start.getTime() <= time)];
            if (week === undefined) continue;
            week.total++;
            for (const part of lift.bodyParts) week.muscles.set(part, (week.muscles.get(part) ?? 0) + 1);
        }
        return weeks;
    }, [lifts, weekStarts]);

    const [weekIndex, setWeekIndex] = useState(WEEKS_SHOWN - 1);
    const [muscle, setMuscle] = useState<bodyPart | null>(null); // null is all of them
    const week = weeks[weekIndex];

    const weekValues = weeks.map((week) => (muscle === null ? week.total : (week.muscles.get(muscle) ?? 0)));
    const maxWeekValue = Math.max(...weekValues, 1);
    // The same for every week, so their bars can be compared
    const maxMuscleValue = Math.max(...weeks.flatMap((week) => [...week.muscles.values()]), 1);

    const isThisWeek = (index: number) => page === 0 && index === WEEKS_SHOWN - 1;
    const formatWeek = (index: number) =>
        isThisWeek(index) ? 'This week' : `Week of ${formatDate(weekStarts[index])}`;

    function changePage(newPage: number) {
        setPage(newPage);
        setWeekIndex(WEEKS_SHOWN - 1);
    }

    return (
        <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-2 sm:p-3">
            <div className="mb-1 flex w-full flex-row items-center justify-between gap-2">
                <button
                    type="button"
                    aria-label={`Previous ${WEEKS_SHOWN} weeks`}
                    disabled={page >= lastPage}
                    className={ARROW_CLASS}
                    onClick={() => changePage(page + 1)}
                >
                    <ChevronLeft />
                </button>
                <div role="status" className="flex flex-col">
                    <span className="text-lg font-bold sm:text-xl">
                        {lifts === null
                            ? error === ''
                                ? 'Loading lifts...'
                                : 'Not loaded'
                            : `${muscle ?? 'All muscles'}: ${countSets(weekValues[weekIndex])}`}
                    </span>
                    <span className="text-sm text-stone-600">{formatWeek(weekIndex)}</span>
                </div>
                <button
                    type="button"
                    aria-label={`Next ${WEEKS_SHOWN} weeks`}
                    disabled={page === 0}
                    className={ARROW_CLASS}
                    onClick={() => changePage(page - 1)}
                >
                    <ChevronRight />
                </button>
            </div>

            {error !== '' && <LoadError error={error} onRetry={loadLifts} />}

            {/* A bar for each week */}
            <div role="group" aria-label="Week" className="flex w-full flex-row">
                {weekValues.map((value, i) => (
                    <button
                        key={i}
                        type="button"
                        aria-pressed={i === weekIndex}
                        aria-label={`${formatWeek(i)}${lifts === null ? '' : `, ${countSets(value)}`}`}
                        className="flex min-w-0 flex-1 flex-col hover:cursor-pointer"
                        onClick={() => setWeekIndex(i)}
                    >
                        <span
                            className={`flex h-40 w-full flex-col items-center justify-end rounded-t-md border-b border-black px-0.5 pt-1 ${i === weekIndex ? 'bg-orange-200' : 'hover:bg-stone-100'}`}
                        >
                            {value > 0 && <span className="text-xs">{value}</span>}
                            <span
                                className={`w-full max-w-8 shrink rounded-t-sm ${BAR_COLOR}`}
                                style={{ height: `${(value / maxWeekValue) * 100}%` }}
                            />
                        </span>
                    </button>
                ))}
            </div>
            {/* Every third week, as there isn't space for all of them on phones */}
            <div aria-hidden="true" className="flex h-5 w-full flex-row text-xs whitespace-nowrap text-stone-600">
                {weekValues.map((_, i) => (
                    <span key={i} className="flex min-w-0 flex-1 justify-center">
                        {i % 3 === 1 && weekStarts[i].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                ))}
            </div>

            {/* A bar for each muscle in the chosen week. Always in the same order, so they don't move between weeks. */}
            <div role="group" aria-label="Muscle" className="mt-2 flex w-full flex-col">
                {VALID_BODY_PARTS.map((part) => {
                    const value = week.muscles.get(part) ?? 0;
                    return (
                        <button
                            key={part}
                            type="button"
                            aria-pressed={part === muscle}
                            className={`flex w-full flex-row items-center gap-2 rounded-md px-2 py-1 text-left hover:cursor-pointer ${part === muscle ? 'bg-orange-200' : 'hover:bg-stone-100'}`}
                            onClick={() => setMuscle(part === muscle ? null : part)}
                        >
                            <span className="w-24 shrink-0 font-medium">{part}</span>
                            <span className="flex h-4 flex-1">
                                <span
                                    className={`rounded-r-sm ${BAR_COLOR}`}
                                    style={{ width: `${(value / maxMuscleValue) * 100}%` }}
                                />
                            </span>
                            <span className="w-8 shrink-0 text-right font-semibold">
                                {lifts !== null && (
                                    <>
                                        {value}
                                        <span className="sr-only"> {value === 1 ? 'set' : 'sets'}</span>
                                    </>
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>

            <p className="mt-2 text-sm text-stone-600">
                Choose a muscle to see its sets each week. Each lift counts as one set for every muscle its exercise
                lists, and &quot;Whole Body&quot; is counted separately.
            </p>
        </div>
    );
};

export default MuscleSets;
