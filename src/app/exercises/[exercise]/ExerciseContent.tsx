'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { readDraft, removeDraft, saveDraft } from '@/lib/drafts';
import { getOneRepMax } from '@/lib/formulas';
import { isHeavierLift, usesMachine } from '@/lib/liftChecks';
import type { Exercise, Lift } from '@/lib/models';
import { replaceUrl } from '@/lib/replaceUrl';
import { useExerciseContext } from '@/app/components/contextProviders/ExerciseProvider';
import { useLiftContext } from '@/app/components/contextProviders/LiftProvider';
import { useRefreshMachines } from '@/app/components/contextProviders/MachineProvider';
import LoadError from '@/app/components/LoadError';
import UnitToggle from '@/app/components/UnitToggle';
import StatusLabel from '@/app/components/StatusLabel';
import Tag from '@/app/components/Tag';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import FavoriteButton from '../FavoriteButton';
import ExerciseNote from './ExerciseNote';
import LogLiftForm, { LOG_FORM_ID_PREFIX } from './LogLiftForm';
import EquivalentLifts from './EquivalentLifts';
import LiftHistory, { PreviousBest } from './LiftHistory';
import EditExercisePanel from './EditExercisePanel';
import { useMachineLabel, useMixKey } from './useMachineLabel';
import {
    getFormEffectiveWeight,
    toDateTimeInputValue,
    usesAccountBodyWeight,
    type LiftFormValues,
} from './LiftFieldInputs';

const PANEL_CLASS =
    'flex flex-col items-center justify-center text-center p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black w-full sm:min-w-144 md:min-w-160 sm:w-[60vw]';

// What the user has typed in the log form, kept on their device until it's logged. null is a field they left empty, so it stays
// empty, unlike undefined, which is filled in for them as usual.
type LogDraft = {
    weight?: number | null;
    addedWeight?: number | null;
    bodyWeight?: number | null; // undefined if it's the account's, as that may be changed elsewhere
    reps?: number | null;
    time?: string; // Only if they changed it
    note?: string;
    notePublic?: boolean;
    machineId?: string | null;
    cableRatio?: number | null;
};

interface ExerciseDetailProps {
    exercise: Exercise;
    onExerciseUpdated: (exercise: Exercise) => void;
    onExerciseDeleted: (exercise: Exercise) => void;
}

// The page for a single exercise, once it has been found
const ExerciseDetail = ({ exercise, onExerciseUpdated, onExerciseDeleted }: ExerciseDetailProps) => {
    const { data, status, update } = useSession();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const weightCoefficient = exercise.weightCoefficient;
    const traditional = weightCoefficient === null;
    // Exercises from '/api/exercises/get' with a userId are always the current user's own
    const isOwned = exercise.userId !== null;

    // Stored in pounds
    const accountBodyWeight: number | null = useMemo(() => data?.user?.bodyWeight ?? null, [data]);

    // Keeps the filters last used on '/exercises'
    const { browseHref } = useExerciseContext();

    const [favoriteError, setFavoriteError] = useState('');

    // Unit toggle, shared across pages & initialized from the user's preference ('UnitProvider').
    // Weights in the URL are always in pounds.
    const { useKgs, setUseKgs } = useUnitContext();

    function handleUnitToggle(newUseKgs: boolean) {
        setUseKgs(newUseKgs);
    }

    // Initial values from the URL ('weight' & 'reps', e.g. from '/calculator'). undefined if missing or invalid.
    // For bodyweight exercises, 'weight' fills added weight instead.
    const [urlValues] = useState(() => {
        function parseInitial(paramName: string, parse: (raw: string) => number): number | undefined {
            const value = parse(searchParams.get(paramName) ?? '');
            return !isNaN(value) && value >= 0 ? value : undefined;
        }
        return { weight: parseInitial('weight', parseFloat), reps: parseInitial('reps', parseInt) };
    });

    // Restores what the user typed before leaving the page or reloading it. Values in the URL take priority, as they were just
    // chosen (they're removed from it once the user changes the form). This component is only displayed once the session & exercises have loaded, so it's never rendered on the server.
    const userId = data?.user?.id;
    const draftName = `log:${exercise.id}`;
    const [draft] = useState<LogDraft>(() => {
        if (userId === undefined || urlValues.weight !== undefined || urlValues.reps !== undefined) return {};
        return readDraft<LogDraft>(userId, draftName) ?? {};
    });

    // Log form state (pounds). Time defaults to now, and is only sent if edited.
    function makeLogValues(bodyWeight: number | null): LiftFormValues {
        return {
            weight: traditional ? (urlValues.weight ?? draft.weight ?? undefined) : undefined,
            addedWeight: traditional ? undefined : (urlValues.weight ?? draft.addedWeight ?? undefined),
            bodyWeight: (draft.bodyWeight === undefined ? bodyWeight : draft.bodyWeight) ?? undefined,
            reps: urlValues.reps ?? draft.reps ?? undefined,
            time: draft.time ?? toDateTimeInputValue(new Date()),
            timeEdited: draft.time !== undefined,
            note: draft.note ?? '',
            notePublic: draft.notePublic ?? false,
            machineId: draft.machineId ?? null,
            cableRatio: draft.cableRatio ?? null,
        };
    }

    const [logValues, setLogValues] = useState<LiftFormValues>(() => makeLogValues(accountBodyWeight));

    // Rep table 1RM set by the user (pounds). null uses the previous best, or the current set if there is none.
    const [tableOneRepMax, setTableOneRepMax] = useState<number | null>(null);
    const [chosenLift, setChosenLift] = useState<Lift | null>(null); // The lift it was chosen from, or null if typed

    // Called when the user changes the form, unlike when it's filled in for them
    function handleLogValuesChange(values: LiftFormValues) {
        setLogValues(values);
        if (values.machineId !== logValues.machineId || values.cableRatio !== logValues.cableRatio) {
            machinePrefilled.current = true;
            // The rep table goes back to the previous best, which is now for another machine
            setTableOneRepMax(null);
            setChosenLift(null);
        }
        if (userId === undefined) return;
        // Until the last lift is loaded, empty fields haven't been left empty by the user
        const empty = lastLiftPrefilled.current ? null : undefined;
        const bodyWeight = values.bodyWeight ?? null;
        const newDraft: LogDraft = {
            weight: traditional ? (values.weight ?? empty) : undefined,
            addedWeight: traditional ? undefined : (values.addedWeight ?? empty),
            bodyWeight: bodyWeight !== accountBodyWeight ? bodyWeight : undefined,
            reps: values.reps ?? empty,
            time: values.timeEdited ? values.time : undefined,
            note: values.note,
            notePublic: values.notePublic,
            // Until then, they're filled in from the last lift instead
            machineId: machinePrefilled.current ? values.machineId : undefined,
            cableRatio: machinePrefilled.current ? (values.cableRatio ?? null) : undefined,
        };
        saveDraft(userId, draftName, newDraft);

        // Otherwise, reloading the page would bring back the URL's values instead of these
        if (searchParams.has('weight') || searchParams.has('reps')) replaceUrl(pathname);
    }

    // Changing this re-mounts the log form's (uncontrolled) inputs with the current values
    const [logResetKey, setLogResetKey] = useState(0);

    // Fills body weight from the account once the session loads (if the user hasn't entered one)
    const bodyWeightPrefilled = useRef(accountBodyWeight !== null || draft.bodyWeight !== undefined);
    useEffect(() => {
        if (bodyWeightPrefilled.current || status === 'loading') return;
        bodyWeightPrefilled.current = true;
        if (accountBodyWeight !== null && logValues.bodyWeight === undefined) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setLogValues((current) => ({ ...current, bodyWeight: accountBodyWeight }));
            setLogResetKey((current) => current + 1);
        }
    }, [status, accountBodyWeight, logValues.bodyWeight]);

    // Current set's equivalent weight & estimated 1RM (pounds), matching how '/api/lifts/create' calculates them
    const effectiveWeight = getFormEffectiveWeight(logValues, weightCoefficient, accountBodyWeight);
    const currentOneRepMax =
        effectiveWeight !== undefined && effectiveWeight > 0 && logValues.reps !== undefined && logValues.reps > 0
            ? getOneRepMax(effectiveWeight, logValues.reps, 'Recommended')
            : undefined;

    // User's lifts for this exercise, oldest first, stored in 'LiftProvider' so revisiting this page shows them immediately.
    // null while loading for the first time (or signed out).
    const { getLiftEntry, refreshLifts, upsertLift, removeLift } = useLiftContext();
    const liftEntry = getLiftEntry(exercise.id);
    const lifts: Lift[] | null = liftEntry.lifts;
    // Errors are only shown when there are no stored lifts to display (e.g. a failed refresh keeps the previous lifts)
    const liftsError = lifts === null ? liftEntry.error : '';

    // Refreshes lifts each visit once signed in ('/api/lifts/get')
    // Re-fetches if the user signs in / out ('refreshLifts' changes with the signed-in user)
    useEffect(() => {
        if (status !== 'authenticated') return;
        refreshLifts(exercise.id);
    }, [status, exercise.id, refreshLifts]);

    // Fills weight & reps from the user's last lift once their lifts load, as the next set is usually similar.
    // Skipped if the URL or the user's draft has either, or they have started filling in the form. Without a last lift, they
    // stay empty.
    const lastLiftPrefilled = useRef(
        [urlValues.weight, urlValues.reps, draft.weight, draft.addedWeight, draft.reps].some(
            (value) => value !== undefined,
        ),
    );
    useEffect(() => {
        if (lastLiftPrefilled.current || lifts === null) return;
        lastLiftPrefilled.current = true;
        const lastLift = lifts[lifts.length - 1];
        const started =
            logValues.weight !== undefined ||
            logValues.addedWeight !== undefined ||
            logValues.reps !== undefined ||
            document.activeElement?.id.startsWith(`${LOG_FORM_ID_PREFIX}-`);
        if (lastLift === undefined || started) return;

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLogValues((current) => ({
            ...current,
            weight: traditional ? lastLift.weight : undefined,
            addedWeight: traditional ? undefined : (lastLift.addedWeight ?? undefined),
            reps: lastLift.reps,
        }));
        setLogResetKey((current) => current + 1);
    }, [lifts, logValues, traditional]);

    // Also fills the machine & ratio from the last lift, even if the URL has a weight, unless the user has chosen them.
    // Only loaded for exercises which use them.
    useRefreshMachines(status === 'authenticated' && usesMachine(exercise.category));
    const machinePrefilled = useRef(draft.machineId !== undefined);
    useEffect(() => {
        if (machinePrefilled.current || lifts === null) return;
        machinePrefilled.current = true;
        const lastLift = lifts[lifts.length - 1];
        if (lastLift === undefined) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLogValues((current) => ({
            ...current,
            machineId: lastLift.machineId,
            cableRatio: lastLift.cableRatio,
        }));
    }, [lifts]);

    // The same weight feels different on each machine & ratio, so progress is only for the ones chosen in the form. For exercises
    // which don't use them, this is every lift.
    const getMixKey = useMixKey();
    const getMachineLabel = useMachineLabel();
    const { machineId, cableRatio } = logValues;
    const mixKey = getMixKey(exercise.category, { machineId, cableRatio });
    const machineLabel = usesMachine(exercise.category)
        ? getMachineLabel({ machineId, cableRatio: cableRatio ?? null })
        : null;
    const comparableLifts = useMemo(
        () => (lifts ?? []).filter((lift) => getMixKey(exercise.category, lift) === mixKey),
        [lifts, getMixKey, exercise.category, mixKey],
    );

    // Best lift (highest estimated 1RM), & the heaviest regardless of reps, for every machine & ratio
    const [bestLifts, heaviestLifts] = useMemo(() => {
        const best = new Map<string, Lift>();
        const heaviest = new Map<string, Lift>();
        for (const lift of lifts ?? []) {
            const key = getMixKey(exercise.category, lift);
            const current = best.get(key);
            if (current === undefined || lift.oneRepMax > current.oneRepMax) best.set(key, lift);
            const currentHeaviest = heaviest.get(key);
            if (currentHeaviest === undefined || isHeavierLift(lift, currentHeaviest)) heaviest.set(key, lift);
        }
        return [best, heaviest];
    }, [lifts, getMixKey, exercise.category]);
    const bestLift = bestLifts.get(mixKey);
    const heaviestLift = heaviestLifts.get(mixKey);
    const bestLiftIds = useMemo(() => new Set([...bestLifts.values()].map((lift) => lift.id)), [bestLifts]);
    const heaviestLiftIds = useMemo(() => new Set([...heaviestLifts.values()].map((lift) => lift.id)), [heaviestLifts]);

    // Follows changes to the lift. If it was deleted, the table goes back to its default (unless the deletion is undone).
    const tableLift = (chosenLift !== null && lifts?.find((lift) => lift.id === chosenLift.id)) || null;
    const tableOverride = chosenLift === null ? tableOneRepMax : (tableLift?.oneRepMax ?? null);
    const [tableExpanded, setTableExpanded] = useState(true);
    const tableRef = useRef<HTMLDivElement>(null);

    function handleTableOneRepMaxChange(oneRepMax: number | null) {
        setTableOneRepMax(oneRepMax);
        setChosenLift(null);
    }

    async function handleLogged(lift: Lift, bodyWeightUpdated: boolean, refresh: boolean) {
        upsertLift(exercise.id, lift);
        if (refresh) refreshLifts(exercise.id);
        if (userId !== undefined) removeDraft(userId, draftName);

        // Keeps the form's values, as the next set is usually similar. The time goes back to now, & the note is
        // cleared, as it was about the last one.
        setLogValues((current) => ({
            ...current,
            time: toDateTimeInputValue(new Date()),
            timeEdited: false,
            note: '',
            notePublic: false,
        }));

        // Also after 'refresh', as the earlier lift may have updated it
        if (bodyWeightUpdated || refresh) await update(); // Updates { data, status } ('useSession')
    }

    async function handleLogUndone(id: string, bodyWeightRestored: boolean) {
        removeLift(exercise.id, id);
        if (bodyWeightRestored) await update();
    }

    // Props of 'LiftHistory', which must stay the same between renders so it only re-renders when needed
    const handleLiftUpdated = useCallback(
        async (lift: Lift, bodyWeightUpdated: boolean) => {
            upsertLift(exercise.id, lift);
            if (bodyWeightUpdated) await update();
        },
        [exercise.id, upsertLift, update],
    );
    const handleLiftDeleted = useCallback((id: string) => removeLift(exercise.id, id), [exercise.id, removeLift]);
    const handleLiftsRetry = useCallback(() => refreshLifts(exercise.id), [exercise.id, refreshLifts]);
    const handleSelectInChart = useCallback((lift: Lift) => {
        setChosenLift(lift);
    }, []);
    const handleUseInTable = useCallback((lift: Lift) => {
        setChosenLift(lift);
        setTableExpanded(true);
        // The table is above the lifts, so it's often off the screen. Focused so keyboard users continue from there too.
        tableRef.current?.focus({ preventScroll: true });
        tableRef.current?.scrollIntoView({ block: 'start' });
    }, []);

    return (
        <div className={PANEL_CLASS}>
            {/* Exercise info */}
            <div className="mb-1 flex flex-row flex-wrap items-center justify-center gap-1">
                <h1 className="mr-1 text-xl font-semibold sm:text-2xl">{exercise.name}</h1>
                {isOwned && <StatusLabel label="Custom" color="orange" />}
                {isOwned && exercise.isSuggested && <StatusLabel label="Suggested" color="green" />}
                {isOwned && exercise.isRejected && <StatusLabel label="Rejected" color="red" />}
                {status === 'authenticated' && <FavoriteButton exercise={exercise} setError={setFavoriteError} />}
            </div>
            {favoriteError !== '' && (
                <p role="alert" className="mb-2 text-sm text-red-700">
                    {favoriteError}
                </p>
            )}

            <div className="mb-1 text-sm text-black">
                <Tag tag={exercise.category} />
                {exercise.bodyParts.map((part) => (
                    <Tag key={part} tag={part} />
                ))}
                {exercise.tags.map((tag) => (
                    <Tag key={tag} tag={tag} />
                ))}
            </div>

            <Link
                href={browseHref}
                className="mb-2 flex flex-row items-center gap-1 text-sm font-medium underline hover:text-orange-600"
            >
                <ArrowLeft size={16} />
                Back to exercises
            </Link>

            {exercise.description !== null && (
                <div className="mb-1 w-0 min-w-full px-4 whitespace-pre-wrap sm:text-lg">{exercise.description}</div>
            )}

            {!traditional && (
                <div className="mb-1 w-0 min-w-full px-4 text-sm text-stone-600">
                    {weightCoefficient === 0
                        ? 'Bodyweight exercise: estimated from your body weight.'
                        : `Weighted bodyweight exercise: equivalent weight = body weight + added weight ÷ ${weightCoefficient}.`}
                </div>
            )}

            {status === 'authenticated' && <ExerciseNote exerciseId={exercise.id} />}

            {isOwned && (
                <EditExercisePanel
                    exercise={exercise}
                    liftCount={lifts?.length ?? null}
                    onUpdated={onExerciseUpdated}
                    onDeleted={() => onExerciseDeleted(exercise)}
                />
            )}

            <div className="my-2 w-full border-t border-black" />

            <UnitToggle falseString="Pounds" trueString="Kilograms" value={useKgs} setValue={handleUnitToggle} />

            {/* Shown first, as context for logging the next set */}
            {lifts !== null && lifts.length > 0 && (
                <PreviousBest
                    lift={bestLift}
                    heaviestLift={heaviestLift}
                    machineLabel={machineLabel}
                    weightCoefficient={weightCoefficient}
                    useKgs={useKgs}
                />
            )}

            <LogLiftForm
                userId={userId}
                exerciseId={exercise.id}
                weightCoefficient={weightCoefficient}
                category={exercise.category}
                values={logValues}
                setValues={handleLogValuesChange}
                resetKey={logResetKey}
                useKgs={useKgs}
                sessionStatus={status}
                effectiveWeight={effectiveWeight}
                oneRepMax={currentOneRepMax}
                usingAccountBodyWeight={usesAccountBodyWeight(logValues, weightCoefficient, accountBodyWeight)}
                accountBodyWeight={accountBodyWeight}
                lifts={lifts}
                comparableLifts={comparableLifts}
                onUnconfirmed={handleLiftsRetry}
                onLogged={handleLogged}
                onUndone={handleLogUndone}
            />

            <EquivalentLifts
                autoOneRepMax={bestLift?.oneRepMax ?? currentOneRepMax}
                autoSourceLabel={bestLift !== undefined ? 'your previous best' : 'the set above'}
                overrideOneRepMax={tableOverride}
                setOverrideOneRepMax={handleTableOneRepMaxChange}
                overrideLift={tableLift}
                expanded={tableExpanded}
                setExpanded={setTableExpanded}
                ref={tableRef}
                useKgs={useKgs}
                weightCoefficient={weightCoefficient}
                bodyWeight={logValues.bodyWeight ?? accountBodyWeight ?? undefined}
            />

            {status === 'authenticated' && (
                <LiftHistory
                    lifts={lifts}
                    bestLiftIds={bestLiftIds}
                    heaviestLiftIds={heaviestLiftIds}
                    mixKey={mixKey}
                    machineLabel={machineLabel}
                    error={liftsError}
                    onRetry={handleLiftsRetry}
                    weightCoefficient={weightCoefficient}
                    category={exercise.category}
                    useKgs={useKgs}
                    accountBodyWeight={accountBodyWeight}
                    onUseInTable={handleUseInTable}
                    onSelectInChart={handleSelectInChart}
                    onUpdated={handleLiftUpdated}
                    onDeleted={handleLiftDeleted}
                />
            )}
        </div>
    );
};

// Finds the exercise matching the URL slug in the exercise provider, refreshing it on each visit
const ExerciseContent = () => {
    const { status } = useSession();
    const router = useRouter();
    const searchParams = useSearchParams();
    const params = useParams<{ exercise: string }>();
    const slug = decodeURIComponent(params.exercise);

    const { exercises, isLoading, error, refreshExercises, upsertExercise, removeExercise, browseHref } =
        useExerciseContext();

    // Refreshes exercises each visit once session has loaded, displaying previous data (if any) meanwhile
    useEffect(() => {
        if (status === 'loading') return;
        refreshExercises();
    }, [status, refreshExercises]);

    // After a rename, the exercise is displayed under its new slug until navigation to the new URL completes
    const [renamedSlug, setRenamedSlug] = useState<string | null>(null);
    const [deleted, setDeleted] = useState(false);

    const exercise = useMemo(() => {
        if (exercises === null) return undefined;
        return (
            exercises.find((ex) => ex.URLSlug === slug) ??
            (renamedSlug !== null ? exercises.find((ex) => ex.URLSlug === renamedSlug) : undefined)
        );
    }, [exercises, slug, renamedSlug]);

    function handleExerciseUpdated(updated: Exercise) {
        upsertExercise(updated);
        if (updated.URLSlug !== slug) {
            setRenamedSlug(updated.URLSlug);
            const query = searchParams.toString();
            router.replace(`/exercises/${updated.URLSlug}${query ? '?' + query : ''}`, { scroll: false });
        }
    }

    function handleExerciseDeleted(deletedExercise: Exercise) {
        setDeleted(true);
        removeExercise(deletedExercise.id);
        router.push(browseHref);
    }

    if (deleted) {
        return (
            <div className={PANEL_CLASS}>
                <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                    Exercise deleted. Returning to exercises...
                </div>
            </div>
        );
    }

    if (exercise === undefined) {
        return (
            <div className={PANEL_CLASS}>
                {/* Still loading, or refreshing (e.g. an exercise created since the last fetch) */}
                {(exercises === null && error === '') || (exercises !== null && isLoading) ? (
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                ) : exercises === null ? (
                    <LoadError error={error} onRetry={refreshExercises} />
                ) : (
                    <>
                        <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">
                            Exercise not found
                        </h1>
                        <div className="mx-4 mb-2 flex flex-row justify-center sm:text-lg">
                            {status === 'authenticated'
                                ? "This exercise doesn't exist, or isn't available to you."
                                : "This exercise doesn't exist, or you may need to sign in to view it."}
                        </div>
                    </>
                )}
                <Link href={browseHref} className="text-blue-700 underline hover:underline sm:no-underline">
                    Back to exercises
                </Link>
            </div>
        );
    }

    // Keyed by id so form state resets when switching exercises (but not when renamed)
    return (
        <ExerciseDetail
            key={exercise.id}
            exercise={exercise}
            onExerciseUpdated={handleExerciseUpdated}
            onExerciseDeleted={handleExerciseDeleted}
        />
    );
};

export default ExerciseContent;
