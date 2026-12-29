'use client';

import { useSession } from 'next-auth/react';
import { useId, useState } from 'react';
import { FaTrash, FaWeightScale } from 'react-icons/fa6';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { MAX_BODY_WEIGHT } from '@/lib/constants';
import { fetchJson } from '@/lib/fetchJson';
import { kgsToPounds, poundsToKgs } from '@/lib/formulas';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import BodyWeightHistory from './BodyWeightHistory';
import FormOutput from './FormOutput';

// 'Update body weight' section of '/account'
const BodyWeightForm = () => {
    const errorId = useId();
    const { data: session, update } = useSession();

    // Unit for entering & displaying body weight, shared with the rest of the site ('UnitProvider')
    const { useKgs, setUseKgs } = useUnitContext();
    const unit: 'lbs' | 'kg' = useKgs ? 'kg' : 'lbs';

    const [newBodyWeight, setNewBodyWeight] = useState('');
    // Values returned by '/api/account/bodyweight' after saving. These take priority over the session values,
    // so a stale value is never displayed while (or if) the session is still refreshing.
    const [savedBodyWeight, setSavedBodyWeight] = useState<{ value: number | null } | null>(null);
    const [savedAutoUpdate, setSavedAutoUpdate] = useState<boolean | null>(null);
    const [errors, setErrors] = useState<string[]>([]);
    const [historyKey, setHistoryKey] = useState(0); // Changed to refresh the history
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    // Stored in pounds
    const currentBodyWeight: number | null =
        savedBodyWeight !== null ? savedBodyWeight.value : (session?.user?.bodyWeight ?? null);
    // Defaults to true, matching the database default
    const currentAutoUpdate: boolean = savedAutoUpdate ?? session?.user?.bodyWeightAutoUpdate ?? true;

    // Formats a body weight (stored in pounds) in the currently selected unit
    function formatBodyWeight(pounds: number): string {
        return useKgs ? `${poundsToKgs(pounds)} kg` : `${pounds} lbs`;
    }

    // Sends body weight and / or auto-update changes to '/api/account/bodyweight', displaying the result
    // Returns whether the update succeeded
    async function submitBodyWeight(
        body: { bodyWeight?: number | null; bodyWeightAutoUpdate?: boolean },
        successMessage: string,
    ): Promise<boolean> {
        setErrors([]);
        start();
        const { ok, data } = await fetchJson('/api/account/bodyweight', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        // Displays error / success from above endpoint
        if (!ok) {
            setErrors(data.details?.bodyWeight ?? []);
            fail(data.error ?? 'Something went wrong. Try again later.');
            return false;
        }

        setSavedBodyWeight({ value: data.bodyWeight });
        setSavedAutoUpdate(data.bodyWeightAutoUpdate);
        if (typeof body.bodyWeight === 'number') setHistoryKey((current) => current + 1);
        succeed(successMessage);
        await update(); // Updates { data, status } ('useSession')
        return true;
    }

    async function handleSubmit() {
        // Checks validity of body weight field, converting to pounds if necessary
        const input = newBodyWeight.trim();
        const value = Number(input);
        const pounds = useKgs ? kgsToPounds(value) : Math.round(value * 100) / 100;

        let error = '';
        if (input.length === 0) {
            error = 'Body weight missing.';
        } else if (!Number.isFinite(value) || pounds <= 0) {
            error = 'Body weight must be a positive number.';
        } else if (pounds > MAX_BODY_WEIGHT) {
            error = `Body weight must be at most ${formatBodyWeight(MAX_BODY_WEIGHT)}.`;
        }

        // Handles error with body weight
        if (error !== '') {
            clear();
            setErrors([error]);
            return;
        }

        const success = await submitBodyWeight(
            { bodyWeight: pounds },
            `Body weight updated to ${formatBodyWeight(pounds)}.`,
        );
        if (success) setNewBodyWeight('');
    }

    async function handleAutoUpdateToggle(checked: boolean) {
        // Shows the new value immediately, reverting if saving fails
        const previous = currentAutoUpdate;
        setSavedAutoUpdate(checked);
        const success = await submitBodyWeight(
            { bodyWeightAutoUpdate: checked },
            checked ? 'Auto-update turned on.' : 'Auto-update turned off.',
        );
        if (!success) setSavedAutoUpdate(previous);
    }

    return (
        <>
            <form
                id="body-weight"
                className="mb-2 flex min-w-[80%] scroll-mt-4 flex-col"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (loading) return;
                    handleSubmit();
                }}
            >
                <h2 className="mx-4 flex flex-row justify-center font-bold sm:text-lg">Update body weight:</h2>

                <div className="mx-4 flex flex-row justify-center sm:text-lg">
                    <span className="mr-1">Current body weight:</span>
                    {currentBodyWeight !== null ? (
                        <span className="font-bold">{formatBodyWeight(currentBodyWeight)}</span>
                    ) : (
                        <span className="text-stone-600">Not set</span>
                    )}
                </div>

                <div className="mx-4 mt-1 flex flex-row gap-2">
                    <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        {...getErrorProps(errorId, errors)}
                        className={`min-w-0 grow rounded-md border-2 p-2 ${errors.length > 0 ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                        aria-label={`New body weight (${unit})`}
                        placeholder={`New body weight (${unit})`}
                        value={newBodyWeight}
                        onChange={(e) => {
                            setNewBodyWeight(e.target.value);
                            setErrors([]);
                            clear();
                        }}
                    />

                    <select
                        aria-label="Body weight unit"
                        className="rounded-md border-2 border-black bg-white p-2 text-black hover:cursor-pointer"
                        value={unit}
                        onChange={(e) => setUseKgs(e.target.value === 'kg')}
                    >
                        <option value="lbs">lbs</option>
                        <option value="kg">kg</option>
                    </select>
                </div>

                <FieldErrors id={errorId} errors={errors} />

                <AccountButton loading={loading}>
                    <FaWeightScale className="mr-4 ml-2 scale-160" />
                    Update body weight
                </AccountButton>

                {currentBodyWeight !== null && (
                    <AccountButton
                        loading={loading}
                        onClick={() => submitBodyWeight({ bodyWeight: null }, 'Body weight removed.')}
                    >
                        <FaTrash className="mr-4 ml-2 scale-160" />
                        Remove body weight
                    </AccountButton>
                )}

                {/* Saves immediately when toggled */}
                <label
                    className={`mx-4 mt-2 flex flex-row items-center gap-2 text-left font-medium sm:text-lg ${loading ? 'hover:cursor-wait' : 'hover:cursor-pointer'}`}
                >
                    <input
                        type="checkbox"
                        className={`scale-125 accent-orange-500 ${loading ? 'hover:cursor-wait' : 'hover:cursor-pointer'}`}
                        checked={currentAutoUpdate}
                        disabled={loading}
                        onChange={(e) => handleAutoUpdateToggle(e.target.checked)}
                    />
                    Auto-update
                </label>

                {/* 'w-0 min-w-full' fills the form's width without widening it */}
                <div className="w-0 min-w-full pr-4 pl-10 text-left text-xs text-stone-600">
                    When on, logging a lift with a body weight also updates your body weight here, as long as that lift
                    is your most recent one. Turn this off to only change it manually.
                </div>

                <FormOutput message={message} />
            </form>
            <BodyWeightHistory useKgs={useKgs} refreshKey={historyKey} />
        </>
    );
};

export default BodyWeightForm;
