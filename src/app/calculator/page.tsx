'use client';

import { Suspense, useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { MAX_TABLE_REPS } from '@/lib/constants';
import { allowedFormula, getOneRepMax, getWeight, poundsToKgs, kgsToPounds } from '@/lib/formulas';
import { getLatestSearchParams, replaceUrl } from '@/lib/replaceUrl';
import { CircleQuestionMark, BicepsFlexed, LogIn, ArrowDown, MoveHorizontal } from 'lucide-react';
import UnitToggle from '@/app/components/UnitToggle';
import { withSignInRedirect } from '@/lib/signInRedirect';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';

// Must mirror 'allowedFormula' from 'lib/formulas.ts':
// "Recommended" | "Brzycki" | "Epley" | "Lombardi" | "OConnor";
const FORMULA_OPTIONS: allowedFormula[] = ['Recommended', 'Brzycki', 'Epley', 'Lombardi', 'OConnor'];

// Reads the URL via useSearchParams (needed to persist weight & reps across refreshes/
// navigation), so it's wrapped in Suspense below.
const CalculatorContent = () => {
    const { data, status } = useSession();

    const searchParams = useSearchParams();
    const pathname = usePathname();

    // Displayed unit, shared across pages & initialized from the user's preference ('UnitProvider')
    const { useKgs, setUseKgs } = useUnitContext();

    // Default values
    // 'defaultWeightLbs' is the canonical (always-pounds) default; see 'weightLbs' below for why weight is
    // stored this way rather than as whatever unit is currently displayed.
    // A round number in the unit displayed when the page opens, or in the user's preferred unit once their session loads.
    // Changing the unit afterwards converts it, like any other weight.
    const [defaultInKgs, setDefaultInKgs] = useState(useKgs);
    const [sessionLoaded, setSessionLoaded] = useState(status !== 'loading');
    if (!sessionLoaded && status !== 'loading') {
        setSessionLoaded(true);
        setDefaultInKgs(data?.user?.prefersKgs === true);
    }
    const defaultWeightLbs = defaultInKgs ? kgsToPounds(50) : 100;
    const defaultReps = 5;
    const defaultFormula: allowedFormula = 'Recommended';

    // Weight is stored internally as a single full-precision pounds value, independent of the displayed unit.
    // Toggling units only flips 'useKgs' and never touches this value, so converting back and forth repeatedly
    // can't compound rounding error the way converting-then-storing-then-reconverting would.
    // The 'weight' URL param always holds this canonical pounds value too, regardless of the active unit.
    // Both 'weightLbs' and 'reps' can be undefined (an empty field) rather than snapping to 0, so clearing
    // a field just clears it instead of leaving a stray "0" with the cursor stuck after it.
    // A param that's simply absent (first-ever visit) falls back to the default; a param that's present but
    // empty (the field was explicitly cleared) stays undefined instead, so a cleared field survives a
    // refresh as cleared rather than silently repopulating with the default.
    function parseInitial<T extends number | null>(
        paramName: string,
        isValid: (n: number) => boolean,
        parse: (raw: string) => number,
        fallback: T,
    ): number | T | undefined {
        if (!searchParams.has(paramName)) return fallback;
        const raw = searchParams.get(paramName) ?? '';
        if (raw === '') return undefined;
        const value = parse(raw);
        return isValid(value) ? value : fallback;
    }

    // null until the user enters a weight (or there's one in the URL), which uses the default
    const [enteredWeightLbs, setWeightLbs] = useState<number | undefined | null>(
        parseInitial('weight', (n) => !isNaN(n) && n >= 0, parseFloat, null),
    );
    const weightLbs = enteredWeightLbs === null ? defaultWeightLbs : enteredWeightLbs;
    const [reps, setReps] = useState<number | undefined>(
        parseInitial('reps', (n) => !isNaN(n) && n >= 0, parseInt, defaultReps),
    );
    const [formula, setFormula] = useState<allowedFormula>(defaultFormula);

    // Equivalent lifts rep range
    const [expanded, setExpanded] = useState(true);
    const [lowerLimit, setLowerLimit] = useState<number | undefined>(1);
    const [upperLimit, setUpperLimit] = useState<number | undefined>(20);

    function roundWeight(value: number) {
        return Math.round(value * 100) / 100;
    }

    // The weight value in whatever unit is currently displayed, derived fresh from the canonical pounds
    // value each render rather than being its own piece of state. Undefined (an empty field) passes through as-is.
    const displayWeight = useMemo(() => {
        if (weightLbs === undefined) return undefined;
        return roundWeight(useKgs ? poundsToKgs(weightLbs) : weightLbs);
    }, [weightLbs, useKgs]);

    // Persists one or more values to the URL (without adding a history entry), so weight/reps
    // survive a refresh or revisit. An empty string is a valid value here (see 'parseInitial' above) - it's
    // how a cleared field is distinguished from a param that was never set.
    function updateSearchParams(updates: Record<string, string>) {
        // Not from 'searchParams', which may not include the previous change yet
        const params = getLatestSearchParams();
        for (const [key, value] of Object.entries(updates)) {
            params.set(key, value);
        }
        replaceUrl(`${pathname}?${params.toString()}`);
    }

    // Flips the displayed unit without touching the underlying canonical weight value.
    function handleUnitToggle(newUseKgs: boolean) {
        setUseKgs(newUseKgs);
    }

    // A negative, empty, or otherwise invalid field clears the value (rather than falling back to 0 or
    // accepting a negative), so the input just empties out and is ready for a fresh number instead of
    // leaving a "0" or a rejected negative behind.
    function handleWeightChange(e: React.ChangeEvent<HTMLInputElement>) {
        const value = parseFloat(e.target.value);
        if (isNaN(value) || value < 0) {
            setWeightLbs(undefined);
            updateSearchParams({ weight: '' });
            return;
        }
        const newWeightLbs = useKgs ? kgsToPounds(value) : value;
        setWeightLbs(newWeightLbs);
        updateSearchParams({ weight: String(newWeightLbs) });
    }

    // Since the field is uncontrolled, an invalid/negative value isn't automatically wiped from the DOM as
    // the user types (that's the point - see the deprecated-file discussion above); this clears the visible
    // text once they leave the field, rather than leaving stray invalid text sitting in it.
    function handleWeightBlur(e: React.FocusEvent<HTMLInputElement>) {
        const value = parseFloat(e.target.value);
        if (isNaN(value) || value < 0) {
            e.target.value = '';
        }
    }

    function handleRepsChange(e: React.ChangeEvent<HTMLInputElement>) {
        const value = parseInt(e.target.value);
        if (isNaN(value) || value < 0) {
            setReps(undefined);
            updateSearchParams({ reps: '' });
            return;
        }
        setReps(value);
        updateSearchParams({ reps: String(value) });
    }

    function handleRepsBlur(e: React.FocusEvent<HTMLInputElement>) {
        const value = parseInt(e.target.value);
        if (isNaN(value) || value < 0) {
            e.target.value = '';
        }
    }

    const oneRepMax = useMemo(() => {
        if (!displayWeight || !reps) return undefined; // Empty or 0
        return getOneRepMax(displayWeight, reps, formula);
    }, [displayWeight, reps, formula]);

    // Brzycki can't be used for 37 or more reps, even though the set itself can be logged (lifts always use "Recommended")
    const canLog = !!displayWeight && !!reps;
    const brzyckiUnavailable = canLog && oneRepMax === undefined;

    const equivalents = useMemo(() => {
        if (
            oneRepMax === undefined ||
            oneRepMax <= 0 ||
            lowerLimit === undefined ||
            upperLimit === undefined ||
            lowerLimit >= upperLimit
        )
            return [];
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

    // Shared styles, matching inputs & cards elsewhere in this project (e.g. '/exercises')
    const inputClass = 'w-full p-2 rounded-md border-2 border-black text-black bg-white';
    const cardClass = 'w-full flex flex-col items-center p-3 rounded-md border-2 border-black bg-white';
    const unit = useKgs ? 'kg' : 'lb';

    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-1 flex flex-row justify-center text-xl font-semibold sm:text-2xl">Lift Calculator</h1>

            <div className="mx-4 mb-3 text-sm text-stone-600">
                Estimate your one-rep max from any set, and see what you could lift for other rep counts.
            </div>

            <UnitToggle falseString="Pounds" trueString="Kilograms" value={useKgs} setValue={handleUnitToggle} />

            {/* Inputs */}
            <div className="grid w-full grid-cols-1 gap-2 px-4 text-left sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                    <label htmlFor="weight" className="font-semibold sm:text-lg">
                        Weight ({useKgs ? 'kgs' : 'lbs'})
                    </label>
                    <input
                        key={useKgs ? 'kg' : 'lb'}
                        type="number"
                        inputMode="decimal"
                        id="weight"
                        name="weight"
                        min="1"
                        step="1"
                        defaultValue={displayWeight ?? ''}
                        className={inputClass}
                        onChange={handleWeightChange}
                        onBlur={handleWeightBlur}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="reps" className="font-semibold sm:text-lg">
                        Reps
                    </label>
                    <input
                        type="number"
                        inputMode="numeric"
                        id="reps"
                        name="reps"
                        min="1"
                        step="1"
                        defaultValue={reps ?? ''}
                        className={inputClass}
                        onChange={handleRepsChange}
                        onBlur={handleRepsBlur}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <div className="flex flex-row items-center gap-1">
                        <label htmlFor="formula" className="font-semibold sm:text-lg">
                            Formula
                        </label>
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
                    <select
                        value={formula}
                        id="formula"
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
                </div>
            </div>

            {/* Result */}
            <div className="mt-3 w-full px-4">
                <div className={cardClass}>
                    <div className="text-sm font-semibold text-stone-600">Estimated 1RM</div>
                    <div className="mb-3 text-3xl font-bold sm:text-4xl">
                        {oneRepMax !== undefined ? `${oneRepMax.toFixed(2)}${unit}` : 'N/A'}
                    </div>
                    {brzyckiUnavailable && (
                        <div className="-mt-2 mb-3 text-sm text-stone-600">
                            Brzycki can&apos;t be used for 37 or more reps. Choose another formula for an estimate.
                        </div>
                    )}

                    {status === 'loading' ? (
                        <div className="flex flex-row items-center justify-center rounded-md border-2 border-black bg-[oklch(63.5%_0.213_47.604)] p-2 px-6 font-medium text-black hover:cursor-wait sm:text-lg">
                            Loading...
                        </div>
                    ) : !canLog ? (
                        <div className="flex flex-row items-center justify-center rounded-md border-2 border-black bg-stone-300 p-2 px-6 font-medium text-stone-600 hover:cursor-not-allowed sm:text-lg">
                            <BicepsFlexed className="mr-2" />
                            Enter weight &amp; reps to log
                        </div>
                    ) : status === 'authenticated' ? (
                        <Link
                            className="flex flex-row items-center justify-center rounded-md border-2 border-black bg-orange-500 p-2 px-6 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:text-lg"
                            href={`/exercises?weight=${weightLbs}&reps=${reps}`}
                        >
                            <BicepsFlexed className="mr-2" />
                            Log this lift
                        </Link>
                    ) : (
                        <Link
                            className="flex flex-row items-center justify-center rounded-md border-2 border-black bg-orange-500 p-2 px-6 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:text-lg"
                            href={withSignInRedirect('/login', `/exercises?weight=${weightLbs}&reps=${reps}`)}
                        >
                            <LogIn className="mr-2" />
                            Sign in to log lift
                        </Link>
                    )}
                </div>
            </div>

            {/* Equivalent lifts */}
            <div className="mt-3 w-full px-4">
                <div className={cardClass}>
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
                                Estimated weight for each rep count, based on your 1RM.
                            </div>

                            <div className="mb-2 flex flex-row items-center justify-center gap-2">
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
                                    className="w-16 rounded-md border-2 border-black bg-white p-1 text-center"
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
                                    className="w-16 rounded-md border-2 border-black bg-white p-1 text-center"
                                    onChange={handleUpperLimitChange}
                                />
                            </div>

                            <div
                                role="region"
                                aria-label="Equivalent lifts table"
                                tabIndex={0} // So it can be scrolled by keyboard
                                className="max-h-80 w-full overflow-y-auto border-2 border-black sm:w-96 sm:text-lg"
                            >
                                <div className="sticky top-0 flex flex-row border-b-2 border-black bg-slate-200 font-semibold">
                                    <div className="w-1/2 border-r border-black py-1 text-center">Reps</div>
                                    <div className="w-1/2 py-1 text-center">Weight</div>
                                </div>
                                {equivalents.length === 0 ? (
                                    <div className="py-2 text-sm text-stone-600">
                                        {brzyckiUnavailable ||
                                        (formula === 'Brzycki' && lowerLimit !== undefined && lowerLimit >= 37)
                                            ? "Brzycki can't be used for 37 or more reps."
                                            : 'Enter weight, reps & a valid rep range.'}
                                    </div>
                                ) : (
                                    equivalents.map((equivalent) => {
                                        return (
                                            <div
                                                key={equivalent.reps}
                                                className={`flex flex-row border-b border-black last:border-b-0 ${equivalent.reps === reps ? 'bg-orange-100 font-semibold' : ''}`}
                                            >
                                                <div className="w-1/2 border-r border-black py-0.5 text-center">
                                                    {equivalent.reps}
                                                </div>
                                                <div className="w-1/2 py-0.5 text-center">{`${equivalent.weight.toFixed(2)}${unit}`}</div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

const Page = () => {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    Loading...
                </div>
            }
        >
            <CalculatorContent />
        </Suspense>
    );
};

export default Page;
