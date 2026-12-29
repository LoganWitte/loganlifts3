'use client';

import { useEffect, useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { BicepsFlexed, CalendarDays, Dumbbell, List, Trophy } from 'lucide-react';
import type { MyLift } from '@/lib/models';
import { replaceUrl } from '@/lib/replaceUrl';
import { withSignInRedirect } from '@/lib/signInRedirect';
import LoadError from '@/app/components/LoadError';
import StatusLabel from '@/app/components/StatusLabel';
import UnitToggle from '@/app/components/UnitToggle';
import ViewToggle from '@/app/components/ViewToggle';
import { useMyLiftsContext } from '@/app/components/contextProviders/MyLiftsProvider';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { formatDay, formatLiftTime, formatSet, formatWeight } from '@/app/exercises/[exercise]/liftDisplay';
import LiftCalendar from './LiftCalendar';
import MuscleSets from './MuscleSets';

type View = 'days' | 'calendar' | 'prs' | 'muscles';
const VIEWS: View[] = ['days', 'calendar', 'prs', 'muscles'];

const VIEW_PARAM = 'view';

type ExerciseGroup = { exercise: MyLift['exercise']; lifts: MyLift[] };
type Day = { key: string; date: Date; exercises: ExerciseGroup[] };

// Groups lifts (newest first) into days, in the user's time zone. Days are newest first, while the exercises & sets within
// them are in the order they were done.
function groupByDay(lifts: MyLift[]): Day[] {
    const days: Day[] = [];
    for (const lift of lifts) {
        const date = new Date(lift.time);
        const key = date.toDateString();
        let day = days.at(-1);
        if (day === undefined || day.key !== key) {
            day = { key, date, exercises: [] };
            days.push(day);
        }

        // Each lift is earlier than the last, so it goes first
        const index = day.exercises.findIndex((group) => group.exercise.id === lift.exercise.id);
        const group = index === -1 ? { exercise: lift.exercise, lifts: [] } : day.exercises.splice(index, 1)[0];
        group.lifts.unshift(lift);
        day.exercises.unshift(group);
    }
    return days;
}

// An exercise's name, linking to its page if it's available
const ExerciseName = ({ exercise }: { exercise: MyLift['exercise'] }) => {
    if (exercise.URLSlug === null) return <span className="font-bold">{exercise.name}</span>;
    return (
        <Link
            href={`/exercises/${exercise.URLSlug}`}
            className="w-fit font-bold wrap-anywhere text-blue-700 underline hover:underline sm:no-underline"
        >
            {exercise.name}
        </Link>
    );
};

// Lifts by day, newest first
const DayList = ({ lifts, prs, useKgs }: { lifts: MyLift[]; prs: MyLift[]; useKgs: boolean }) => {
    const days = useMemo(() => groupByDay(lifts), [lifts]);
    const prIds = useMemo(() => new Set(prs.map((lift) => lift.id)), [prs]);

    return days.map((day) => (
        <section key={day.key} className="flex w-full flex-col rounded-md border-2 border-black bg-white p-3 text-left">
            <h2 className="mb-2 border-b border-black pb-1 text-lg font-semibold sm:text-xl">{formatDay(day.date)}</h2>
            <div className="flex flex-col gap-3">
                {day.exercises.map(({ exercise, lifts }) => (
                    <div key={exercise.id} className="flex flex-col">
                        <h3 className="sm:text-lg">
                            <ExerciseName exercise={exercise} />
                        </h3>
                        <ul className="flex flex-col">
                            {lifts.map((lift) => (
                                <li
                                    key={lift.id}
                                    className="flex flex-row flex-wrap items-center justify-between gap-x-4 border-b border-stone-300 py-1 last:border-b-0"
                                >
                                    <span className="flex flex-row items-center gap-2 font-semibold">
                                        {formatSet(lift, useKgs)}
                                        {prIds.has(lift.id) && <StatusLabel label="PR" color="orange" />}
                                    </span>
                                    <span className="text-sm text-stone-600">
                                        1RM {formatWeight(lift.oneRepMax, useKgs)}
                                    </span>
                                    {lift.note !== null && (
                                        <p className="w-full text-sm wrap-anywhere whitespace-pre-wrap">{lift.note}</p>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    ));
};

// The best lift for each exercise, matching the PRs on profiles
const PrList = ({ prs, useKgs }: { prs: MyLift[]; useKgs: boolean }) => {
    return prs.map((lift) => (
        <div
            key={lift.id}
            className="flex w-full flex-col gap-1 rounded-md border-2 border-black bg-white p-3 text-left sm:flex-row sm:items-center sm:justify-between"
        >
            <h2 className="sm:text-lg">
                <ExerciseName exercise={lift.exercise} />
            </h2>
            <div className="flex flex-col sm:items-end">
                <span className="font-semibold">{formatSet(lift, useKgs)}</span>
                <span className="text-sm">
                    Estimated 1RM: <span className="font-semibold">{formatWeight(lift.oneRepMax, useKgs)}</span>
                </span>
                <span className="text-xs text-stone-600">{formatLiftTime(lift.time)}</span>
            </div>
        </div>
    ));
};

const BUTTON_CLASS =
    'flex w-fit flex-row items-center rounded-md border-2 border-black bg-orange-500 p-2 px-6 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:text-lg';

const Message = ({ children }: { children: ReactNode }) => <p className="py-2 sm:text-lg">{children}</p>;

// The signed-in user's lifts for every exercise ('/lifts'). Lifts are edited from their exercise's page.
const MyLiftsContent = () => {
    const { status } = useSession();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Saved in the URL, so it's kept after returning from an exercise
    const viewParam = searchParams.get(VIEW_PARAM);
    const view = VIEWS.find((option) => option === viewParam) ?? 'days';
    function setView(newView: View) {
        replaceUrl(newView === 'days' ? pathname : `${pathname}?${VIEW_PARAM}=${newView}`);
    }

    // Unit toggle, shared across pages & initialized from the user's preference ('UnitProvider')
    const { useKgs, setUseKgs } = useUnitContext();

    // Refreshes lifts each visit, displaying previous data (if any) meanwhile
    const { myLifts, isLoading, error, refreshMyLifts, loadOlderLifts } = useMyLiftsContext();
    useEffect(() => {
        if (status !== 'authenticated') return;
        refreshMyLifts();
    }, [status, refreshMyLifts]);

    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">My Lifts</h1>

            {status === 'unauthenticated' ? (
                <>
                    <Message>Sign in to see your lifts.</Message>
                    <Link href={withSignInRedirect('/login', pathname)} className={BUTTON_CLASS}>
                        Sign in
                    </Link>
                </>
            ) : myLifts === null ? (
                error !== '' ? (
                    <LoadError error={error} onRetry={refreshMyLifts} />
                ) : (
                    <Message>Loading lifts...</Message>
                )
            ) : myLifts.lifts.length === 0 ? (
                <>
                    <Message>No lifts logged yet. Choose an exercise to log your first.</Message>
                    <Link href="/exercises" className={BUTTON_CLASS}>
                        <Dumbbell className="mr-2" />
                        Browse exercises
                    </Link>
                </>
            ) : (
                <>
                    <div className="mx-4 mb-2 sm:text-lg">
                        {myLifts.total.toLocaleString()} {myLifts.total === 1 ? 'lift' : 'lifts'} across{' '}
                        {myLifts.prs.length} {myLifts.prs.length === 1 ? 'exercise' : 'exercises'}. Only you can see
                        this page.
                    </div>

                    <UnitToggle falseString="Pounds" trueString="Kilograms" value={useKgs} setValue={setUseKgs} />

                    <ViewToggle
                        label="View"
                        options={[
                            { value: 'days', label: 'By day', icon: <List size={18} /> },
                            { value: 'calendar', label: 'Calendar', icon: <CalendarDays size={18} /> },
                            { value: 'prs', label: 'PRs', icon: <Trophy size={18} /> },
                            { value: 'muscles', label: 'Muscles', icon: <BicepsFlexed size={18} /> },
                        ]}
                        value={view}
                        setValue={setView}
                    />

                    <div className="mt-3 flex w-full flex-col items-center gap-3 sm:px-4">
                        {view === 'days' ? (
                            <DayList lifts={myLifts.lifts} prs={myLifts.prs} useKgs={useKgs} />
                        ) : view === 'calendar' ? (
                            <LiftCalendar
                                firstTime={myLifts.firstTime}
                                renderLifts={(lifts) => <DayList lifts={lifts} prs={myLifts.prs} useKgs={useKgs} />}
                            />
                        ) : view === 'muscles' ? (
                            <MuscleSets firstTime={myLifts.firstTime} />
                        ) : (
                            <PrList prs={myLifts.prs} useKgs={useKgs} />
                        )}

                        {/* Failed refresh, or failed to load older lifts */}
                        {error !== '' && <LoadError error={error} onRetry={refreshMyLifts} />}

                        {view === 'days' && myLifts.hasMore && (
                            <button
                                type="button"
                                disabled={isLoading}
                                className="w-fit rounded-md border-2 border-black bg-white px-4 py-1 font-medium hover:cursor-pointer hover:bg-orange-100 disabled:cursor-wait disabled:opacity-60"
                                onClick={loadOlderLifts}
                            >
                                {isLoading ? 'Loading...' : `Show more (${myLifts.total - myLifts.lifts.length} older)`}
                            </button>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default MyLiftsContent;
