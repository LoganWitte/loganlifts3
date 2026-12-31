'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { BicepsFlexed, CalendarDays, Dumbbell, List, Pencil, Save, Trash2, Trophy, Weight, X } from 'lucide-react';
import type { Lift, MyLift } from '@/lib/models';
import { isHeavierLift } from '@/lib/liftChecks';
import { replaceUrl } from '@/lib/replaceUrl';
import { withSignInRedirect } from '@/lib/signInRedirect';
import ActionButton from '@/app/components/ActionButton';
import LiftLabels, { LIFT_LABELS_HINT } from '@/app/components/LiftLabels';
import LoadError from '@/app/components/LoadError';
import UnitToggle from '@/app/components/UnitToggle';
import ViewToggle from '@/app/components/ViewToggle';
import { useLiftContext } from '@/app/components/contextProviders/LiftProvider';
import { useRefreshMachines } from '@/app/components/contextProviders/MachineProvider';
import { useMyLiftsContext } from '@/app/components/contextProviders/MyLiftsProvider';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import DeletedLiftBar from '@/app/exercises/[exercise]/DeletedLiftBar';
import useLiftEditor from '@/app/exercises/[exercise]/useLiftEditor';
import { useMachineLabel, useMixKey } from '@/app/exercises/[exercise]/useMachineLabel';
import { formatDay, formatLiftTime, formatSet, formatWeight } from '@/app/exercises/[exercise]/liftDisplay';
import LiftCalendar from './LiftCalendar';
import MuscleSets from './MuscleSets';

type View = 'days' | 'calendar' | 'prs' | '1rms' | 'muscles';
const VIEWS: View[] = ['days', 'calendar', 'prs', '1rms', 'muscles'];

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

// The last change the user made, displayed until the next one
type Change = { type: 'updated' | 'deleted'; lift: MyLift; bodyWeightUpdated?: boolean };

// The best lift (highest estimated 1RM) & heaviest lift for an exercise, machine & cable ratio. Often the same lift.
type LiftRecord = { pr: MyLift; heaviest: MyLift };

interface LiftItemProps {
    lift: MyLift;
    isPr: boolean;
    isHeaviest: boolean;
    useKgs: boolean;
    onChange: (change: Change) => void;
}

// A single lift, which can be edited or deleted
const LiftItem = ({ lift, isPr, isHeaviest, useKgs, onChange }: LiftItemProps) => {
    const { data, update } = useSession();
    const { upsertMyLift, removeMyLift } = useMyLiftsContext();
    const { getLiftEntry, upsertLift, removeLift } = useLiftContext();
    const { exercise } = lift;
    const machineLabel = useMachineLabel()(lift);
    // Whether the exercise's page has been visited, which has its own copy of the lift
    const isStoredElsewhere = getLiftEntry(exercise.id).lifts !== null;

    const { editing, formLoading, ...editor } = useLiftEditor({
        lift,
        weightCoefficient: exercise.weightCoefficient,
        category: exercise.category,
        useKgs,
        accountBodyWeight: data?.user?.bodyWeight ?? null,
        onUpdated: (updated, bodyWeightUpdated) => {
            const newLift = { ...toMyLift(updated), exercise };
            upsertMyLift(newLift);
            if (isStoredElsewhere) upsertLift(exercise.id, updated);
            onChange({ type: 'updated', lift: newLift, bodyWeightUpdated });
            if (bodyWeightUpdated) update();
        },
        onDeleted: () => {
            removeMyLift(lift.id);
            if (isStoredElsewhere) removeLift(exercise.id, lift.id);
            onChange({ type: 'deleted', lift });
        },
    });

    return (
        <li className="border-b border-stone-300 py-1 last:border-b-0">
            {editing ? (
                <div className="my-1 rounded-md border-2 border-black bg-slate-100 p-3">
                    {editor.fields}
                    <div className="mt-2 flex flex-row flex-wrap gap-2">
                        <ActionButton
                            small
                            label="Save"
                            icon={<Save size={16} />}
                            disabled={formLoading}
                            loading={formLoading}
                            onClick={editor.handleSave}
                        />
                        <ActionButton
                            small
                            label="Cancel"
                            icon={<X size={16} />}
                            disabled={formLoading}
                            loading={false}
                            onClick={editor.cancelEditing}
                        />
                        <ActionButton
                            small
                            label="Delete"
                            icon={<Trash2 size={16} />}
                            disabled={formLoading}
                            loading={formLoading}
                            onClick={editor.handleDelete}
                        />
                    </div>
                    {editor.output}
                </div>
            ) : (
                <>
                    <div className="flex flex-row items-center gap-2">
                        <div className="flex grow flex-row flex-wrap items-center justify-between gap-x-4">
                            <span className="flex flex-row items-center gap-2 font-semibold">
                                {formatSet(lift, useKgs)}
                                <LiftLabels isPr={isPr} isHeaviest={isHeaviest} />
                            </span>
                            <span className="text-sm text-stone-600">
                                Est. 1RM {formatWeight(lift.oneRepMax, useKgs)}
                            </span>
                        </div>
                        <button
                            type="button"
                            aria-label={`Edit or delete ${exercise.name}, ${formatSet(lift, useKgs)}`}
                            className="shrink-0 rounded-md p-1.5 text-stone-600 hover:cursor-pointer hover:bg-stone-200 hover:text-black"
                            onClick={editor.startEditing}
                        >
                            <Pencil size={16} />
                        </button>
                    </div>
                    {machineLabel !== null && <p className="text-xs wrap-anywhere text-stone-600">{machineLabel}</p>}
                    {lift.note !== null && (
                        <p className="w-full text-sm wrap-anywhere whitespace-pre-wrap">{lift.note}</p>
                    )}
                </>
            )}
        </li>
    );
};

// Keeps only what '/lifts' uses from a lift returned by the API
function toMyLift(lift: Lift): Omit<MyLift, 'exercise'> {
    const { id, weight, reps, oneRepMax, bodyWeight, addedWeight, time, note, notePublic, machineId, cableRatio } =
        lift;
    return { id, weight, reps, oneRepMax, bodyWeight, addedWeight, time, note, notePublic, machineId, cableRatio };
}

interface DayListProps {
    lifts: MyLift[];
    records: LiftRecord[];
    useKgs: boolean;
    onChange: (change: Change) => void;
}

// Lifts by day, newest first
const DayList = ({ lifts, records, useKgs, onChange }: DayListProps) => {
    const days = useMemo(() => groupByDay(lifts), [lifts]);
    const prIds = useMemo(() => new Set(records.map(({ pr }) => pr.id)), [records]);
    const heaviestIds = useMemo(() => new Set(records.map(({ heaviest }) => heaviest.id)), [records]);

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
                                <LiftItem
                                    key={lift.id}
                                    lift={lift}
                                    isPr={prIds.has(lift.id)}
                                    isHeaviest={heaviestIds.has(lift.id)}
                                    useKgs={useKgs}
                                    onChange={onChange}
                                />
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    ));
};

// The best lift for each exercise, or the heaviest. If it was done on different machines or cable ratios, each has its own.
const RecordList = ({ records, type, useKgs }: { records: LiftRecord[]; type: keyof LiftRecord; useKgs: boolean }) => {
    const getMachineLabel = useMachineLabel();
    const exercises = useMemo(() => {
        const exercises = new Map<string, LiftRecord[]>(); // Keyed by exercise id, in the same order as 'records'
        for (const record of records) {
            const { id } = record.pr.exercise;
            exercises.set(id, [...(exercises.get(id) ?? []), record]);
        }
        return [...exercises.values()];
    }, [records]);

    return exercises.map((exerciseRecords) => (
        <div
            key={exerciseRecords[0].pr.exercise.id}
            className="flex w-full flex-col gap-1 rounded-md border-2 border-black bg-white p-3 text-left sm:flex-row sm:justify-between"
        >
            <h2 className="sm:text-lg">
                <ExerciseName exercise={exerciseRecords[0].pr.exercise} />
            </h2>
            <ul className="flex flex-col gap-2">
                {exerciseRecords
                    .map((record) => ({
                        lift: record[type],
                        isBoth: record.pr.id === record.heaviest.id,
                        label:
                            getMachineLabel(record[type]) ?? (exerciseRecords.length > 1 ? 'No machine chosen' : null),
                    }))
                    .sort((a, b) => (a.label ?? '').localeCompare(b.label ?? '', undefined, { numeric: true }))
                    .map(({ lift, isBoth, label }) => (
                        <li key={lift.id} className="flex flex-col sm:items-end">
                            {label !== null && <span className="text-sm font-medium wrap-anywhere">{label}</span>}
                            <span className="flex flex-row flex-wrap items-center gap-1 font-semibold">
                                <span className="mr-1">{formatSet(lift, useKgs)}</span>
                                <LiftLabels isPr={type === 'pr' || isBoth} isHeaviest={type === 'heaviest' || isBoth} />
                            </span>
                            <span className="text-sm">
                                Estimated 1RM:{' '}
                                <span className="font-semibold">{formatWeight(lift.oneRepMax, useKgs)}</span>
                            </span>
                            <span className="text-xs text-stone-600">{formatLiftTime(lift.time)}</span>
                        </li>
                    ))}
            </ul>
        </div>
    ));
};

const BUTTON_CLASS =
    'flex w-fit flex-row items-center rounded-md border-2 border-black bg-orange-500 p-2 px-6 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:text-lg';

const Message = ({ children }: { children: ReactNode }) => <p className="py-2 sm:text-lg">{children}</p>;

// The signed-in user's lifts for every exercise ('/lifts')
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
    const { myLifts, isLoading, error, refreshMyLifts, loadOlderLifts, upsertMyLift } = useMyLiftsContext();
    useEffect(() => {
        if (status !== 'authenticated') return;
        refreshMyLifts();
    }, [status, refreshMyLifts]);

    useRefreshMachines(status === 'authenticated');

    // If a machine was just deleted, its PRs are combined with those of lifts without one, like the API does
    const getMixKey = useMixKey();
    const records = useMemo(() => {
        const getKey = (lift: MyLift) => `${lift.exercise.id}|${getMixKey(lift.exercise.category, lift)}`;
        const best = new Map<string, MyLift>();
        for (const lift of myLifts?.prs ?? []) {
            const key = getKey(lift);
            const current = best.get(key);
            if (current === undefined || lift.oneRepMax > current.oneRepMax) best.set(key, lift);
        }
        const heaviest = new Map<string, MyLift>();
        for (const lift of myLifts?.heaviest ?? []) {
            const key = getKey(lift);
            const current = heaviest.get(key);
            if (current === undefined || isHeavierLift(lift, current)) heaviest.set(key, lift);
        }
        return [...best].map(([key, pr]): LiftRecord => ({ pr, heaviest: heaviest.get(key) ?? pr }));
    }, [myLifts, getMixKey]);
    const exerciseCount = new Set(records.map(({ pr }) => pr.exercise.id)).size;

    const [change, setChange] = useState<Change | null>(null);
    const { getLiftEntry, upsertLift } = useLiftContext();
    function handleRestored(lift: Lift, exercise: MyLift['exercise']) {
        const restored = { ...toMyLift(lift), exercise };
        upsertMyLift(restored);
        if (getLiftEntry(exercise.id).lifts !== null) upsertLift(exercise.id, lift);
        setChange(null);
    }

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
                        {myLifts.total.toLocaleString()} {myLifts.total === 1 ? 'lift' : 'lifts'} across {exerciseCount}{' '}
                        {exerciseCount === 1 ? 'exercise' : 'exercises'}. Only you can see this page.
                    </div>

                    <UnitToggle falseString="Pounds" trueString="Kilograms" value={useKgs} setValue={setUseKgs} />

                    <ViewToggle
                        label="View"
                        options={[
                            { value: 'days', label: 'By day', icon: <List size={18} /> },
                            { value: 'calendar', label: 'Calendar', icon: <CalendarDays size={18} /> },
                            { value: 'prs', label: 'PRs', icon: <Trophy size={18} /> },
                            { value: '1rms', label: '1RMs', icon: <Weight size={18} /> },
                            { value: 'muscles', label: 'Muscles', icon: <BicepsFlexed size={18} /> },
                        ]}
                        value={view}
                        setValue={setView}
                    />

                    <div className="mt-3 flex w-full flex-col items-center gap-3 sm:px-4">
                        {view === 'days' ? (
                            <DayList lifts={myLifts.lifts} records={records} useKgs={useKgs} onChange={setChange} />
                        ) : view === 'calendar' ? (
                            <LiftCalendar
                                firstTime={myLifts.firstTime}
                                renderLifts={(lifts) => (
                                    <DayList lifts={lifts} records={records} useKgs={useKgs} onChange={setChange} />
                                )}
                            />
                        ) : view === 'muscles' ? (
                            <MuscleSets firstTime={myLifts.firstTime} />
                        ) : (
                            <>
                                <p className="text-sm text-stone-600">{LIFT_LABELS_HINT}</p>
                                <RecordList
                                    records={records}
                                    type={view === 'prs' ? 'pr' : 'heaviest'}
                                    useKgs={useKgs}
                                />
                            </>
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

            {/* Stays at the bottom of the screen, as the list is long */}
            {change !== null && status === 'authenticated' && (
                <div className="sticky bottom-[calc(0.5rem+env(safe-area-inset-bottom))] mt-3 w-full sm:px-4">
                    {change.type === 'deleted' ? (
                        <DeletedLiftBar
                            key={change.lift.id}
                            lift={change.lift}
                            exerciseId={change.lift.exercise.id}
                            exerciseName={change.lift.exercise.name}
                            weightCoefficient={change.lift.exercise.weightCoefficient}
                            useKgs={useKgs}
                            onRestored={(lift) => handleRestored(lift, change.lift.exercise)}
                        />
                    ) : (
                        <p
                            role="status"
                            className="rounded-md border-2 border-black bg-orange-100 px-3 py-1 text-left text-sm"
                        >
                            Updated {change.lift.exercise.name}, {formatSet(change.lift, useKgs)},{' '}
                            {formatLiftTime(change.lift.time)}.
                            {change.bodyWeightUpdated && ' Your account body weight was updated.'}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
};

export default MyLiftsContent;
