'use client';

import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import Link from 'next/link';
import { ArrowDown, CircleQuestionMark, MoveHorizontal, RotateCcw } from 'lucide-react';
import { MAX_TABLE_REPS } from '@/lib/constants';
import { allowedFormula, getWeight, kgsToPounds } from '@/lib/formulas';
import type { Lift } from '@/lib/models';
import { formatWeight, toDisplayWeight } from './liftDisplay';

// Must mirror 'allowedFormula' from 'lib/formulas.ts', matching '/calculator'
const FORMULA_OPTIONS: allowedFormula[] = ['Recommended', 'Brzycki', 'Epley', 'Lombardi', 'OConnor'];

interface EquivalentLiftsProps {
    // 1RM (pounds) displayed by default: the user's previous best, otherwise the set being logged
    autoOneRepMax: number | undefined;
    autoSourceLabel: string;
    // 1RM (pounds) set by the user (typed, or chosen from a previous lift). null uses 'autoOneRepMax'.
    overrideOneRepMax: number | null;
    setOverrideOneRepMax: (oneRepMax: number | null) => void;
    overrideLift: Lift | null; // The previous lift 'overrideOneRepMax' was chosen from, or null if typed
    // Controlled by the parent, as choosing a lift opens the table & scrolls to it ('ref')
    expanded: boolean;
    setExpanded: (expanded: boolean) => void;
    ref: Ref<HTMLDivElement>;
    useKgs: boolean;
    weightCoefficient: number | null;
    // Body weight (pounds) used for the added weight column (weighted bodyweight exercises)
    bodyWeight: number | undefined;
}

// Rep table ("Equivalent Lifts") with an adjustable 1RM, like '/calculator'.
// For bodyweight exercises, weights are equivalent weights (bodyWeight + addedWeight / k). For weighted
// bodyweight exercises (k > 0), the added weight needed for each rep count is also shown, if a body weight is known.
const EquivalentLifts = ({
    autoOneRepMax,
    autoSourceLabel,
    overrideOneRepMax,
    setOverrideOneRepMax,
    overrideLift,
    expanded,
    setExpanded,
    ref,
    useKgs,
    weightCoefficient,
    bodyWeight,
}: EquivalentLiftsProps) => {
    const [formula, setFormula] = useState<allowedFormula>('Recommended');
    const [lowerLimit, setLowerLimit] = useState<number | undefined>(1);
    const [upperLimit, setUpperLimit] = useState<number | undefined>(20);

    const oneRepMax = overrideOneRepMax ?? autoOneRepMax;
    const showAddedWeight = weightCoefficient !== null && weightCoefficient > 0 && bodyWeight !== undefined;

    // 1RM input text, in the displayed unit. Kept in sync with 'oneRepMax' except while the user is typing in it.
    const [oneRepMaxText, setOneRepMaxText] = useState('');
    const oneRepMaxFocused = useRef(false);
    useEffect(() => {
        if (oneRepMaxFocused.current) return;

        setOneRepMaxText(oneRepMax !== undefined ? String(toDisplayWeight(oneRepMax, useKgs)) : '');
    }, [oneRepMax, useKgs]);

    function handleOneRepMaxChange(e: React.ChangeEvent<HTMLInputElement>) {
        setOneRepMaxText(e.target.value);
        const value = parseFloat(e.target.value);
        if (isNaN(value) || value <= 0) return;
        setOverrideOneRepMax(useKgs ? kgsToPounds(value) : value);
    }

    // Weights (pounds) for each rep count in the range
    const equivalents = useMemo(() => {
        if (
            oneRepMax === undefined ||
            oneRepMax <= 0 ||
            lowerLimit === undefined ||
            upperLimit === undefined ||
            lowerLimit >= upperLimit
        )
            return [];
        // Brzycki can't be used for 37 or more reps, so those are left out
        return Array.from({ length: upperLimit - lowerLimit + 1 }, (_, i) => {
            const currentReps = i + lowerLimit;
            return { reps: currentReps, weight: getWeight(oneRepMax, currentReps, formula) };
        }).filter((equivalent): equivalent is { reps: number; weight: number } => equivalent.weight !== undefined);
    }, [oneRepMax, lowerLimit, upperLimit, formula]);

    function handleLowerLimitChange(e: React.ChangeEvent<HTMLInputElement>) {
        const value = parseInt(e.target.value);
        setLowerLimit(isNaN(value) || value < 1 ? undefined : Math.min(value, MAX_TABLE_REPS));
    }
    function handleUpperLimitChange(e: React.ChangeEvent<HTMLInputElement>) {
        const value = parseInt(e.target.value);
        setUpperLimit(isNaN(value) || value < 1 ? undefined : Math.min(value, MAX_TABLE_REPS));
    }

    // Added weight needed for an equivalent weight: (weight - bodyWeight) * k. "—" if body weight alone is enough.
    function formatAddedWeight(weight: number): string {
        const added = (weight - bodyWeight!) * weightCoefficient!;
        return added >= 0 ? formatWeight(added, useKgs) : '—';
    }

    const columnWidth = showAddedWeight ? 'w-1/3' : 'w-1/2';

    // Shared input style, matching '/calculator'
    const inputClass = 'p-1 rounded-md border-2 border-black bg-white';

    return (
        <div ref={ref} tabIndex={-1} className="mt-3 mb-2 w-full scroll-mt-4 px-4 outline-none">
            <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                <h2>
                    <button
                        type="button"
                        aria-expanded={expanded}
                        className="flex items-center rounded-md px-2 py-1 text-lg font-semibold hover:cursor-pointer hover:bg-stone-200 sm:text-xl"
                        onClick={() => setExpanded(!expanded)}
                    >
                        Equivalent Lifts
                        <ArrowDown
                            className={`ml-1 transition-[rotate] duration-300 ease-in-out ${expanded && '-rotate-180'}`}
                        />
                    </button>
                </h2>

                {expanded && (
                    <>
                        <div className="mb-2 text-sm text-stone-600">
                            Estimated {weightCoefficient === null ? 'weight' : 'equivalent weight'} for each rep count,
                            based on a 1RM.
                        </div>

                        <div className="mb-2 flex flex-row flex-wrap items-center justify-center gap-x-4 gap-y-2">
                            <div className="flex flex-col items-center">
                                <div className="flex flex-row items-center gap-2">
                                    <label htmlFor="table-one-rep-max" className="font-semibold">
                                        1RM ({useKgs ? 'kgs' : 'lbs'}):
                                    </label>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        id="table-one-rep-max"
                                        min="0"
                                        step="any"
                                        value={oneRepMaxText}
                                        className={`${inputClass} w-24`}
                                        onChange={handleOneRepMaxChange}
                                        onFocus={() => {
                                            oneRepMaxFocused.current = true;
                                        }}
                                        onBlur={() => {
                                            oneRepMaxFocused.current = false;
                                            setOneRepMaxText(
                                                oneRepMax !== undefined
                                                    ? String(toDisplayWeight(oneRepMax, useKgs))
                                                    : '',
                                            );
                                        }}
                                    />
                                    {overrideOneRepMax !== null && (
                                        <button
                                            type="button"
                                            title={`Reset to ${autoSourceLabel}`}
                                            aria-label={`Reset to ${autoSourceLabel}`}
                                            className="rounded-full p-1 opacity-75 hover:cursor-pointer hover:bg-stone-200 hover:opacity-100"
                                            onClick={() => setOverrideOneRepMax(null)}
                                        >
                                            <RotateCcw size={20} />
                                        </button>
                                    )}
                                </div>
                                <div className="text-xs text-stone-600">
                                    {overrideLift !== null
                                        ? `From your ${formatWeight(overrideLift.weight, useKgs)} × ${overrideLift.reps} lift.`
                                        : overrideOneRepMax !== null
                                          ? 'Custom 1RM.'
                                          : oneRepMax !== undefined && `From ${autoSourceLabel}.`}
                                </div>
                            </div>

                            <div className="flex flex-row items-center gap-2">
                                <label htmlFor="table-formula" className="font-semibold">
                                    Formula:
                                </label>
                                <select
                                    value={formula}
                                    id="table-formula"
                                    onChange={(e) => {
                                        if (FORMULA_OPTIONS.includes(e.target.value as allowedFormula)) {
                                            setFormula(e.target.value as allowedFormula);
                                        }
                                    }}
                                    className={`${inputClass} hover:cursor-pointer`}
                                >
                                    <option value="Recommended">Recommended</option>
                                    <option value="Brzycki">Brzycki</option>
                                    <option value="Epley">Epley</option>
                                    <option value="Lombardi">Lombardi</option>
                                    <option value="OConnor">O&apos;Connor</option>
                                </select>
                                <Link
                                    href="/calculator/info"
                                    prefetch={false} // Its formulas need a large library, which most visitors never use
                                    title="How the formulas work"
                                    aria-label="How the formulas work"
                                >
                                    <CircleQuestionMark
                                        size={20}
                                        className="opacity-75 hover:cursor-pointer hover:opacity-100"
                                    />
                                </Link>
                            </div>

                            <div className="flex flex-row items-center gap-2">
                                <span className="font-semibold">Rep range:</span>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    id="lowerLimit"
                                    name="lowerLimit"
                                    aria-label="Lowest rep count"
                                    min="1"
                                    max={
                                        upperLimit === undefined || isNaN(upperLimit) ? MAX_TABLE_REPS : upperLimit - 1
                                    }
                                    step="1"
                                    value={lowerLimit ?? ''}
                                    className={`${inputClass} w-16 text-center`}
                                    onChange={handleLowerLimitChange}
                                />
                                <MoveHorizontal />
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    id="upperLimit"
                                    name="upperLimit"
                                    aria-label="Highest rep count"
                                    min={lowerLimit === undefined || isNaN(lowerLimit) ? 1 : lowerLimit + 1}
                                    max={MAX_TABLE_REPS}
                                    step="1"
                                    value={upperLimit ?? ''}
                                    className={`${inputClass} w-16 text-center`}
                                    onChange={handleUpperLimitChange}
                                />
                            </div>
                        </div>

                        <div
                            role="region"
                            aria-label="Equivalent lifts table"
                            tabIndex={0} // So it can be scrolled by keyboard
                            className={`w-full ${showAddedWeight ? 'sm:w-[32rem]' : 'sm:w-96'} max-h-80 overflow-y-auto border-2 border-black sm:text-lg`}
                        >
                            <div className="sticky top-0 flex flex-row border-b-2 border-black bg-slate-200 font-semibold">
                                <div className={`${columnWidth} border-r border-black py-1 text-center`}>Reps</div>
                                <div
                                    className={`${columnWidth} py-1 text-center ${showAddedWeight ? 'border-r border-black' : ''}`}
                                >
                                    {weightCoefficient === null ? 'Weight' : 'Equivalent'}
                                </div>
                                {showAddedWeight && <div className={`${columnWidth} py-1 text-center`}>Added</div>}
                            </div>
                            {equivalents.length === 0 ? (
                                <div className="py-2 text-center text-sm text-stone-600">
                                    {formula === 'Brzycki' && lowerLimit !== undefined && lowerLimit >= 37
                                        ? "Brzycki can't be used for 37 or more reps."
                                        : 'Enter a 1RM & a valid rep range.'}
                                </div>
                            ) : (
                                equivalents.map((equivalent) => (
                                    <div
                                        key={equivalent.reps}
                                        className="flex flex-row border-b border-black last:border-b-0"
                                    >
                                        <div className={`${columnWidth} border-r border-black py-0.5 text-center`}>
                                            {equivalent.reps}
                                        </div>
                                        <div
                                            className={`${columnWidth} py-0.5 text-center ${showAddedWeight ? 'border-r border-black' : ''}`}
                                        >
                                            {formatWeight(equivalent.weight, useKgs)}
                                        </div>
                                        {showAddedWeight && (
                                            <div className={`${columnWidth} py-0.5 text-center`}>
                                                {formatAddedWeight(equivalent.weight)}
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default EquivalentLifts;
