'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BicepsFlexed, LogIn, Trophy, Undo2 } from 'lucide-react';
import { checkLiftFields, checkCalculatedWeight, usesCableRatio, type LiftFieldErrors } from '@/lib/liftChecks';
import { throwConfetti } from '@/lib/confetti';
import { readDraft, removeDraft, saveDraft } from '@/lib/drafts';
import { fetchJson } from '@/lib/fetchJson';
import { withSignInRedirect } from '@/lib/signInRedirect';
import type { Category, DeleteLiftRequest, Lift } from '@/lib/models';
import LastSession from './LastSession';
import LiftFieldInputs, { EMPTY_LIFT_FIELD_ERRORS, toLiftFields, type LiftFormValues } from './LiftFieldInputs';
import { formatWeight } from './liftDisplay';
import { useMixKey } from './useMachineLabel';

export const LOG_FORM_ID_PREFIX = 'log'; // Prefix of its input ids

// Smallest 1RM increase (pounds) that counts as a new PR. Retyping the same weight in the other unit can differ slightly.
const MIN_PR_INCREASE = 0.1;

// A lift which was sent to be logged, but may not have been. Sending it again with the same id can't log it twice.
type Attempt = { id: string | undefined; fields: string };

const RETRY_DELAY_MS = 1000;

interface LogLiftFormProps {
    userId: string | undefined; // undefined if signed out
    exerciseId: string;
    weightCoefficient: number | null;
    category: Category;
    values: LiftFormValues;
    setValues: (values: LiftFormValues) => void;
    resetKey: number;
    useKgs: boolean;
    sessionStatus: 'loading' | 'authenticated' | 'unauthenticated';
    // Calculated by the parent from 'values' (pounds), as the rep table also uses them
    effectiveWeight: number | undefined;
    oneRepMax: number | undefined;
    // Whether 'effectiveWeight' uses the account body weight, as no body weight was entered
    usingAccountBodyWeight: boolean;
    accountBodyWeight: number | null;
    lifts: Lift[] | null; // The user's lifts for this exercise, or null while loading
    comparableLifts: Lift[]; // Those with the machine & ratio which are chosen
    // Called if a lift was sent without a response, to load the user's lifts & find out whether it was saved
    onUnconfirmed: () => void;
    // Called after a lift is logged. The parent adds it to the lift list and resets the form's time.
    // 'refresh' is true if an earlier lift may have been saved without a response, so the list should be loaded again.
    onLogged: (lift: Lift, bodyWeightUpdated: boolean, refresh: boolean) => void;
    // Called after the lift which was just logged is undone
    onUndone: (id: string, bodyWeightRestored: boolean) => void;
}

// Form for logging a new lift, with the set's estimated 1RM (and equivalent lift, for bodyweight exercises)
const LogLiftForm = ({
    userId,
    exerciseId,
    weightCoefficient,
    category,
    values,
    setValues,
    resetKey,
    useKgs,
    sessionStatus,
    effectiveWeight,
    oneRepMax,
    usingAccountBodyWeight,
    accountBodyWeight,
    lifts,
    comparableLifts,
    onUnconfirmed,
    onLogged,
    onUndone,
}: LogLiftFormProps) => {
    const traditional = weightCoefficient === null;
    const getMixKey = useMixKey();

    // Returns to this page after signing in, keeping the entered weight & reps (read by 'ExerciseContent')
    const pathname = usePathname();
    // Left out if both are empty, so the user's last lift is used instead.
    const loginWeight = traditional ? values.weight : values.addedWeight;
    const loginHref = withSignInRedirect(
        '/login',
        loginWeight === undefined && values.reps === undefined
            ? pathname
            : `${pathname}?weight=${loginWeight ?? ''}&reps=${values.reps ?? ''}`,
    );

    // Form outputs
    const [fieldErrors, setFieldErrors] = useState<LiftFieldErrors>(EMPTY_LIFT_FIELD_ERRORS);
    const [logOutput, setLogOutput] = useState<string[]>([]);
    const [logOutputColor, setLogOutputColor] = useState<'black' | 'red' | 'green'>('black');
    const [formLoading, setFormLoading] = useState(false);
    // Set after logging a new PR (1RMs in pounds), or a new heaviest weight. Both if the lift is both.
    const [newPr, setNewPr] = useState<{ from: number; to: number } | null>(null);
    const [newHeaviest, setNewHeaviest] = useState<{ from: number; to: number } | null>(null);
    const submitRef = useRef<HTMLButtonElement>(null);
    // The lift which was just logged, while it can be undone
    const [undoable, setUndoable] = useState<Pick<DeleteLiftRequest, 'id' | 'previousBodyWeight'> | null>(null);

    // Saved on the device too, in case the page is reloaded before trying again
    const unconfirmed = useRef<Attempt | null>(null);
    const attemptDraft = `log-attempt:${exerciseId}`;
    function setUnconfirmed(attempt: Attempt | null) {
        unconfirmed.current = attempt;
        if (userId === undefined) return;
        if (attempt !== null) saveDraft(userId, attemptDraft, attempt);
        else removeDraft(userId, attemptDraft);
    }

    // 'previousBest' & 'previousHeaviest' are the highest 1RM & weight of the user's other lifts for this exercise (& machine),
    // or null if there are none
    function celebrateIfRecord(lift: Lift, previousBest: number | null, previousHeaviest: number | null) {
        const isPr = previousBest !== null && lift.oneRepMax - previousBest >= MIN_PR_INCREASE;
        const isHeaviest = previousHeaviest !== null && lift.weight - previousHeaviest >= MIN_PR_INCREASE;
        if (isPr) setNewPr({ from: previousBest, to: lift.oneRepMax });
        if (isHeaviest) setNewHeaviest({ from: previousHeaviest, to: lift.weight });
        if (isPr || isHeaviest) throwConfetti(submitRef.current);
    }

    // Once the user's lifts load, an unconfirmed lift which is one of them was saved. Its id must then not be used again, as
    // their next set could be the same & would be ignored.
    const confirmAttempt = useEffectEvent((lifts: Lift[]) => {
        if (userId === undefined) return;
        const attempt = unconfirmed.current ?? readDraft<Attempt>(userId, attemptDraft);
        const lift = attempt !== null ? lifts.find(({ id }) => id === attempt.id) : undefined;
        if (lift === undefined) return;

        setUnconfirmed(null);
        setLogOutput([`Your ${formatWeight(lift.weight, useKgs)} × ${lift.reps} lift was saved.`]);
        setLogOutputColor('green');
        setUndoable({ id: lift.id, previousBodyWeight: null });
        const others = lifts.filter(
            (other) => other.id !== lift.id && getMixKey(category, other) === getMixKey(category, lift),
        );
        const getHighest = (values: number[]) => (values.length > 0 ? Math.max(...values) : null);
        celebrateIfRecord(
            lift,
            getHighest(others.map(({ oneRepMax }) => oneRepMax)),
            getHighest(others.map(({ weight }) => weight)),
        );
        onLogged(lift, true, false); // It may have updated the account body weight
    });
    useEffect(() => {
        if (lifts !== null) confirmAttempt(lifts);
    }, [lifts]);

    // Checks again when the internet connection returns
    useEffect(() => {
        function handleOnline() {
            if (unconfirmed.current !== null) onUnconfirmed();
        }
        window.addEventListener('online', handleOnline);
        return () => window.removeEventListener('online', handleOnline);
    }, [onUnconfirmed]);

    function clearOutput() {
        setLogOutput([]);
        setLogOutputColor('black');
        setNewPr(null);
        setNewHeaviest(null);
        setUndoable(null);
    }

    // Form submit handler
    async function handleLogSubmit() {
        document.body.style.cursor = 'wait';
        setFormLoading(true);

        // Clears output fields
        clearOutput();
        setFieldErrors(EMPTY_LIFT_FIELD_ERRORS);

        // Checks validity of input fields, then the calculated weight
        const fields = toLiftFields(values, weightCoefficient);
        const fieldsCheck = checkLiftFields(fields, weightCoefficient, useKgs);
        const weightCheck = checkCalculatedWeight(effectiveWeight, weightCoefficient, useKgs);

        // Highlights invalid input fields & displays their errors
        if (!fieldsCheck.status || !weightCheck.status) {
            setFieldErrors(
                !fieldsCheck.status ? fieldsCheck.errors : { ...EMPTY_LIFT_FIELD_ERRORS, ...weightCheck.errors },
            );
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        }

        // Logs lift using '/api/lifts/create' endpoint
        // If the same lift was sent before without a response, its id is used again
        const previousAttempt =
            unconfirmed.current ?? (userId !== undefined ? readDraft<Attempt>(userId, attemptDraft) : null);
        const fieldsKey = JSON.stringify(fields);
        const attempt: Attempt =
            previousAttempt?.fields === fieldsKey ? previousAttempt : { id: crypto.randomUUID?.(), fields: fieldsKey }; // undefined on 'http' sites, e.g. testing on a phone
        const send = () =>
            fetchJson('/api/lifts/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: attempt.id,
                    exerciseId: exerciseId,
                    ...fields,
                }),
            });

        let result = await send();
        if (result.status === undefined && attempt.id !== undefined) {
            // Often works the second time with weak signal
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
            result = await send();
        }

        // Displays error / success from above endpoint
        const data = result.data;
        if (!result.ok) {
            if (data.details) {
                setFieldErrors({ ...EMPTY_LIFT_FIELD_ERRORS, ...data.details });
            }
            if (result.status === undefined && attempt.id !== undefined) {
                setUnconfirmed(attempt);
                onUnconfirmed();
                setLogOutput([
                    "Couldn't confirm that this lift was saved. Check your internet connection, then log it again. It won't be logged twice.",
                ]);
            } else {
                setLogOutput([data.error ?? 'Something went wrong. Try again later.']);
            }
            setLogOutputColor('red');
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        } else {
            const lift: Lift = data.lift;
            const previousBest: number | null = data.previousBest;
            setLogOutput([
                `Logged ${formatWeight(lift.weight, useKgs)} × ${lift.reps}.` +
                    (previousBest !== null
                        ? ''
                        : data.isFirstLift
                          ? ' This is your first lift for this exercise!'
                          : ` It's your first with this machine${usesCableRatio(category) ? ' and ratio' : ''}, so it sets your starting point.`) +
                    (data.bodyWeightUpdated ? ' Your account body weight was updated.' : ''),
            ]);
            setLogOutputColor('green');
            document.body.style.cursor = 'default';
            setFormLoading(false);
            celebrateIfRecord(lift, previousBest, data.previousHeaviest);
            setUndoable({ id: lift.id, previousBodyWeight: data.previousBodyWeight });
            setUnconfirmed(null);
            onLogged(lift, data.bodyWeightUpdated === true, previousAttempt !== null);
            return;
        }
    }

    async function handleUndo() {
        if (undoable === null || formLoading) return;
        document.body.style.cursor = 'wait';
        setFormLoading(true);

        // Deletes lift using '/api/lifts/delete' endpoint
        const { ok, status, data } = await fetchJson('/api/lifts/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...undoable, isUndo: true }),
        });
        document.body.style.cursor = 'default';
        setFormLoading(false);

        // 404 if it was already deleted, e.g. the last response was lost
        if (!ok && status !== 404) {
            setLogOutput([data.error ?? 'Something went wrong. Try again later.']);
            setLogOutputColor('red');
            return;
        }

        clearOutput();
        setLogOutput([
            'Lift removed.' + (data.bodyWeightRestored ? ' Your account body weight was changed back.' : ''),
        ]);
        onUndone(undoable.id, data.bodyWeightRestored === true);
    }

    return (
        <form
            className="mt-3 w-full px-4"
            onSubmit={(e) => {
                e.preventDefault();
                if (formLoading) return;
                handleLogSubmit();
            }}
        >
            <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                <h2 className="mb-2 text-lg font-semibold sm:text-xl">Log a lift</h2>

                {lifts !== null && lifts.length > 0 && (
                    <LastSession
                        lifts={comparableLifts}
                        weightCoefficient={weightCoefficient}
                        category={category}
                        useKgs={useKgs}
                    />
                )}

                <LiftFieldInputs
                    values={values}
                    setValues={setValues}
                    errors={fieldErrors}
                    setErrors={setFieldErrors}
                    weightCoefficient={weightCoefficient}
                    category={category}
                    useKgs={useKgs}
                    accountBodyWeight={accountBodyWeight}
                    resetKey={resetKey}
                    isSignedIn={sessionStatus === 'authenticated'}
                    showPlates={category === 'Barbell'}
                    idPrefix={LOG_FORM_ID_PREFIX}
                    onChange={clearOutput}
                />

                {/* Result, matching '/calculator' */}
                <div className="mt-3 flex w-full flex-col items-center border-t border-black pt-3">
                    <div className="text-sm font-semibold text-stone-600">Estimated 1RM</div>
                    <div className="text-3xl font-bold sm:text-4xl">
                        {oneRepMax !== undefined ? formatWeight(oneRepMax, useKgs) : 'N/A'}
                    </div>

                    {/* Equivalent lift (bodyWeight + addedWeight / k), for bodyweight exercises */}
                    {!traditional && (
                        <div className="text-sm text-stone-600 sm:text-base">
                            Equivalent lift:{' '}
                            {effectiveWeight !== undefined && values.reps !== undefined
                                ? `${formatWeight(effectiveWeight, useKgs)} × ${values.reps}`
                                : `N/A (enter your ${effectiveWeight === undefined ? 'body weight' : 'reps'})`}
                        </div>
                    )}

                    {usingAccountBodyWeight && accountBodyWeight !== null && (
                        <div className="mt-1 w-0 min-w-full px-4 text-xs text-stone-600">
                            No body weight entered, so your account body weight (
                            {formatWeight(accountBodyWeight, useKgs)}) is used and saved with this lift.
                        </div>
                    )}

                    <div className="mt-3">
                        {sessionStatus === 'loading' ? (
                            <div className="flex flex-row items-center justify-center rounded-md border-2 border-black bg-[oklch(63.5%_0.213_47.604)] p-2 px-6 font-medium text-black hover:cursor-wait sm:text-lg">
                                Loading...
                            </div>
                        ) : sessionStatus === 'authenticated' ? (
                            <button
                                ref={submitRef}
                                type="submit"
                                className={`flex flex-row items-center justify-center rounded-md border-2 border-black p-2 px-6 font-medium text-black sm:text-lg ${formLoading ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                            >
                                <BicepsFlexed className="mr-2" />
                                Log this lift
                            </button>
                        ) : (
                            <Link
                                className="flex flex-row items-center justify-center rounded-md border-2 border-black bg-orange-500 p-2 px-6 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:text-lg"
                                href={loginHref}
                            >
                                <LogIn className="mr-2" />
                                Sign in to log lift
                            </Link>
                        )}
                    </div>

                    {logOutput.length > 0 && (
                        <div role="alert" className="w-full">
                            {(newPr !== null || newHeaviest !== null) && (
                                <div className="mt-3 flex w-full flex-col items-center rounded-md border-2 border-black bg-orange-200 p-2">
                                    <div className="flex flex-row items-center gap-2 text-xl font-bold sm:text-2xl">
                                        <Trophy />
                                        New {newPr === null ? '1RM' : newHeaviest === null ? 'PR' : 'PR and 1RM'}!
                                    </div>
                                    {newPr !== null && (
                                        <div className="text-sm sm:text-base">
                                            Your estimated 1RM went up by{' '}
                                            <span className="font-semibold">
                                                {formatWeight(newPr.to - newPr.from, useKgs)}
                                            </span>{' '}
                                            ({formatWeight(newPr.from, useKgs)} → {formatWeight(newPr.to, useKgs)}).
                                        </div>
                                    )}
                                    {newHeaviest !== null && (
                                        <div className="text-sm sm:text-base">
                                            Your heaviest weight went up by{' '}
                                            <span className="font-semibold">
                                                {formatWeight(newHeaviest.to - newHeaviest.from, useKgs)}
                                            </span>{' '}
                                            ({formatWeight(newHeaviest.from, useKgs)} →{' '}
                                            {formatWeight(newHeaviest.to, useKgs)}).
                                        </div>
                                    )}
                                </div>
                            )}
                            <ul
                                className={`mt-1 flex w-0 min-w-full flex-col items-center text-sm ${logOutputColor === 'red' ? 'text-red-700' : logOutputColor === 'green' ? 'text-green-800' : 'text-black'}`}
                            >
                                {logOutput.map((output, i) => {
                                    return (
                                        <li key={i} className="mx-4">
                                            {output}
                                        </li>
                                    );
                                })}
                            </ul>
                            {undoable !== null && (
                                <div className="mt-1 flex justify-center">
                                    <button
                                        type="button"
                                        className="flex flex-row items-center gap-1 rounded-md px-2 py-1 font-medium underline hover:cursor-pointer hover:bg-stone-200"
                                        onClick={handleUndo}
                                    >
                                        <Undo2 size={16} />
                                        Undo
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </form>
    );
};

export default LogLiftForm;
