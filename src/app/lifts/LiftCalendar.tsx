'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MyLift } from '@/lib/models';
import { replaceUrl } from '@/lib/replaceUrl';
import LoadError from '@/app/components/LoadError';
import { useMyLiftsContext } from '@/app/components/contextProviders/MyLiftsProvider';

interface LiftCalendarProps {
    firstTime: string | null; // Time of the user's oldest lift, which is the first month available
    renderLifts: (lifts: MyLift[]) => ReactNode; // Displays the lifts for the chosen day, or for the whole month
}

type MonthDay = { year: number; month: number; day: number | null }; // 'month' starts from 0 like 'Date'

const DATE_PARAM = 'date';

// Reads "2026-12" or "2026-12-29", or returns null if it's missing or invalid
function parseDate(value: string | null): MonthDay | null {
    const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value ?? '');
    if (match === null) return null;
    const month = Number(match[2]) - 1;
    if (month < 0 || month > 11) return null;
    return { year: Number(match[1]), month, day: match[3] === undefined ? null : Number(match[3]) };
}

function formatDate({ year, month, day }: MonthDay): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${year}-${pad(month + 1)}${day === null ? '' : `-${pad(day)}`}`;
}

// Months since year 0, so they can be compared & counted
function toMonthIndex(date: Date): number {
    return date.getFullYear() * 12 + date.getMonth();
}

// The first day of the week where the user is (0 is Sunday), or Sunday if the browser can't tell
function getFirstWeekday(): number {
    try {
        const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
            getWeekInfo?: () => { firstDay: number };
            weekInfo?: { firstDay: number };
        };
        return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 0) % 7; // 7 is Sunday
    } catch {
        return 0;
    }
}

const ARROW_CLASS =
    'rounded-md border-2 border-black bg-white p-1 hover:cursor-pointer hover:bg-orange-100 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white';

// A month at a time, marking the days the user lifted. Choosing a day only displays its lifts.
const LiftCalendar = ({ firstTime, renderLifts }: LiftCalendarProps) => {
    const { status } = useSession();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Months from the user's first lift until now
    const today = new Date();
    const lastMonth = toMonthIndex(today);
    const firstMonth = firstTime === null ? lastMonth : Math.min(toMonthIndex(new Date(firstTime)), lastMonth);

    // Saved in the URL, so it's kept after returning from an exercise
    const [chosen, setChosen] = useState<MonthDay>(
        () =>
            parseDate(searchParams.get(DATE_PARAM)) ?? {
                year: today.getFullYear(),
                month: today.getMonth(),
                day: null,
            },
    );
    const monthIndex = Math.min(Math.max(chosen.year * 12 + chosen.month, firstMonth), lastMonth);
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12;

    function choose(newMonthIndex: number, day: number | null) {
        const date = { year: Math.floor(newMonthIndex / 12), month: newMonthIndex % 12, day };
        setChosen(date);
        replaceUrl(`${pathname}?view=calendar&${DATE_PARAM}=${formatDate(date)}`);
    }

    // Refreshes the month each visit, displaying previous data (if any) meanwhile
    const { getMonthLifts, refreshMonthLifts } = useMyLiftsContext();
    const { lifts, error } = getMonthLifts(year, month);
    useEffect(() => {
        if (status !== 'authenticated') return;
        refreshMonthLifts(year, month);
    }, [status, year, month, refreshMonthLifts]);

    const liftsByDay = useMemo(() => {
        const days = new Map<number, MyLift[]>();
        for (const lift of lifts ?? []) {
            const day = new Date(lift.time).getDate();
            days.set(day, [...(days.get(day) ?? []), lift]);
        }
        return days;
    }, [lifts]);

    // Ignored if the day has no lifts (e.g. after deleting them), or its month isn't available
    const isChosenMonth = chosen.year * 12 + chosen.month === monthIndex;
    const chosenDay = isChosenMonth && chosen.day !== null && liftsByDay.has(chosen.day) ? chosen.day : null;

    // Weeks of the month, with null for days outside of it
    const firstWeekday = getFirstWeekday();
    const blankDays = (new Date(year, month, 1).getDay() - firstWeekday + 7) % 7;
    const dayCount = new Date(year, month + 1, 0).getDate();
    const weeks = Array.from({ length: Math.ceil((blankDays + dayCount) / 7) }, (_, week) =>
        Array.from({ length: 7 }, (_, i) => {
            const day = week * 7 + i - blankDays + 1;
            return day >= 1 && day <= dayCount ? day : null;
        }),
    );

    const formatMonth = (index: number) =>
        new Date(Math.floor(index / 12), index % 12, 1).toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
        });
    const countLifts = (count: number) => `${count} ${count === 1 ? 'lift' : 'lifts'}`;

    return (
        <>
            <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-2 sm:p-3">
                <div className="mb-2 flex w-full max-w-md flex-row items-center justify-between gap-2">
                    <button
                        type="button"
                        aria-label="Previous month"
                        disabled={monthIndex <= firstMonth}
                        className={ARROW_CLASS}
                        onClick={() => choose(monthIndex - 1, null)}
                    >
                        <ChevronLeft />
                    </button>
                    <select
                        aria-label="Month"
                        className="min-w-0 rounded-md border-2 border-black bg-white p-1 font-semibold hover:cursor-pointer sm:text-lg"
                        value={monthIndex}
                        onChange={(e) => choose(Number(e.target.value), null)}
                    >
                        {Array.from({ length: lastMonth - firstMonth + 1 }, (_, i) => lastMonth - i).map((index) => (
                            <option key={index} value={index}>
                                {formatMonth(index)}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        aria-label="Next month"
                        disabled={monthIndex >= lastMonth}
                        className={ARROW_CLASS}
                        onClick={() => choose(monthIndex + 1, null)}
                    >
                        <ChevronRight />
                    </button>
                </div>

                <table className="w-full max-w-md table-fixed border-separate border-spacing-1">
                    <caption className="sr-only">Days you lifted in {formatMonth(monthIndex)}</caption>
                    <thead>
                        <tr>
                            {Array.from({ length: 7 }, (_, i) => {
                                // January 1st, 2023 was a Sunday
                                const weekday = new Date(2023, 0, 1 + ((firstWeekday + i) % 7));
                                return (
                                    <th key={i} scope="col" className="text-xs font-semibold text-stone-600 sm:text-sm">
                                        <span className="sr-only">
                                            {weekday.toLocaleDateString(undefined, { weekday: 'long' })}
                                        </span>
                                        <span aria-hidden="true">
                                            {weekday.toLocaleDateString(undefined, { weekday: 'short' })}
                                        </span>
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {weeks.map((week, i) => (
                            <tr key={i}>
                                {week.map((day, j) => {
                                    if (day === null) return <td key={j} />;
                                    const dayLifts = liftsByDay.get(day);
                                    const isToday = monthIndex === lastMonth && day === today.getDate();
                                    const cellClass = `flex h-10 w-full items-center justify-center rounded-md border-2 ${isToday ? 'font-bold underline' : ''}`;
                                    return (
                                        <td key={j} className="p-0" aria-current={isToday ? 'date' : undefined}>
                                            {dayLifts === undefined ? (
                                                <span className={`${cellClass} border-transparent text-stone-600`}>
                                                    {day}
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    aria-pressed={day === chosenDay}
                                                    aria-label={`${new Date(year, month, day).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}, ${countLifts(dayLifts.length)}`}
                                                    className={`${cellClass} border-black font-semibold hover:cursor-pointer ${day === chosenDay ? 'bg-black text-white' : 'bg-orange-500 hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                                                    onClick={() => choose(monthIndex, day === chosenDay ? null : day)}
                                                >
                                                    {day}
                                                </button>
                                            )}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>

                <p role="status" className="mt-1 text-sm">
                    {lifts === null
                        ? error === '' && 'Loading lifts...'
                        : lifts.length === 0
                          ? 'No lifts this month.'
                          : `${countLifts(lifts.length)} on ${liftsByDay.size} ${liftsByDay.size === 1 ? 'day' : 'days'} this month.`}
                </p>
                {chosenDay !== null && (
                    <button
                        type="button"
                        className="text-sm text-blue-700 underline hover:cursor-pointer"
                        onClick={() => choose(monthIndex, null)}
                    >
                        Show the whole month
                    </button>
                )}
            </div>

            {error !== '' && <LoadError error={error} onRetry={() => refreshMonthLifts(year, month)} />}

            {lifts !== null && renderLifts(chosenDay === null ? lifts : (liftsByDay.get(chosenDay) ?? []))}
        </>
    );
};

export default LiftCalendar;
