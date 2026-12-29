'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BicepsFlexed, LogIn, Trophy } from 'lucide-react';
import { checkLiftFields, checkCalculatedWeight, type LiftFieldErrors } from '@/lib/liftChecks';
import { throwConfetti } from '@/lib/confetti';
import { fetchJson } from '@/lib/fetchJson';
import { withSignInRedirect } from '@/lib/signInRedirect';
import type { Lift } from '@/lib/models';
import LiftFieldInputs, { EMPTY_LIFT_FIELD_ERRORS, toLiftFields, type LiftFormValues } from './LiftFieldInputs';
import { formatWeight } from './liftDisplay';

export const LOG_FORM_ID_PREFIX = 'log'; // Prefix of its input ids

// Smallest 1RM increase (pounds) that counts as a new PR. Retyping the same weight in the other unit can differ slightly.
const MIN_PR_INCREASE = 0.1;

interface LogLiftFormProps {
    exerciseId: string;
    weightCoefficient: number | null;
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
    // Called after a lift is logged. The parent adds it to the lift list and resets the form's time.
    onLogged: (lift: Lift, bodyWeightUpdated: boolean) => void;
}

// Form for logging a new lift, with the set's estimated 1RM (and equivalent lift, for bodyweight exercises)
const LogLiftForm = ({
    exerciseId,
    weightCoefficient,
    values,
    setValues,
    resetKey,
    useKgs,
    sessionStatus,
    effectiveWeight,
    oneRepMax,
    usingAccountBodyWeight,
    accountBodyWeight,
    onLogged,
}: LogLiftFormProps) => {
    const traditional = weightCoefficient === null;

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
    // Set after logging a new PR (1RMs in pounds)
    const [newPr, setNewPr] = useState<{ from: number; to: number } | null>(null);
    const submitRef = useRef<HTMLButtonElement>(null);

    function clearOutput() {
        setLogOutput([]);
        setLogOutputColor('black');
        setNewPr(null);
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
        const result = await fetchJson('/api/lifts/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                exerciseId: exerciseId,
                ...fields,
            }),
        });

        // Displays error / success from above endpoint
        const data = result.data;
        if (!result.ok) {
            if (data.details) {
                setFieldErrors({ ...EMPTY_LIFT_FIELD_ERRORS, ...data.details });
            }
            setLogOutput([data.error ?? 'Something went wrong. Try again later.']);
            setLogOutputColor('red');
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        } else {
            const lift: Lift = data.lift;
            const previousBest: number | null = data.previousBest;
            setLogOutput([
                `Logged ${formatWeight(lift.weight, useKgs)} × ${lift.reps}.` +
                    (previousBest === null ? ' This is your first lift for this exercise!' : '') +
                    (data.bodyWeightUpdated ? ' Your account body weight was updated.' : ''),
            ]);
            setLogOutputColor('green');
            document.body.style.cursor = 'default';
            setFormLoading(false);
            if (previousBest !== null && lift.oneRepMax - previousBest >= MIN_PR_INCREASE) {
                setNewPr({ from: previousBest, to: lift.oneRepMax });
                throwConfetti(submitRef.current);
            }
            onLogged(lift, data.bodyWeightUpdated === true);
            return;
        }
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

                <LiftFieldInputs
                    values={values}
                    setValues={setValues}
                    errors={fieldErrors}
                    setErrors={setFieldErrors}
                    weightCoefficient={weightCoefficient}
                    useKgs={useKgs}
                    accountBodyWeight={accountBodyWeight}
                    resetKey={resetKey}
                    showNote={sessionStatus === 'authenticated'}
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
                            {newPr !== null && (
                                <div className="mt-3 flex w-full flex-col items-center rounded-md border-2 border-black bg-orange-200 p-2">
                                    <div className="flex flex-row items-center gap-2 text-xl font-bold sm:text-2xl">
                                        <Trophy />
                                        New PR!
                                    </div>
                                    <div className="text-sm sm:text-base">
                                        Your estimated 1RM went up by{' '}
                                        <span className="font-semibold">
                                            {formatWeight(newPr.to - newPr.from, useKgs)}
                                        </span>{' '}
                                        ({formatWeight(newPr.from, useKgs)} → {formatWeight(newPr.to, useKgs)}).
                                    </div>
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
                        </div>
                    )}
                </div>
            </div>
        </form>
    );
};

export default LogLiftForm;
