'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { MAX_LIFT_WEIGHT } from '@/lib/constants';
import { kgsToPounds, poundsToKgs } from '@/lib/formulas';
import {
    BARS,
    COMMON_PLATES,
    PLATES,
    getPlateLoads,
    getWarmUpSets,
    type PlateLoad,
    type PlateUnit,
} from '@/lib/plates';
import { replaceUrl } from '@/lib/replaceUrl';
import UnitToggle from '@/app/components/UnitToggle';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';

// The user's bar & plates for each unit, kept on their device as they usually train with the same ones
type Settings = Record<PlateUnit, { bar: number; plates: number[] }>;

const SETTINGS_KEY = 'plates';
const DEFAULT_SETTINGS: Settings = {
    lb: { bar: 45, plates: COMMON_PLATES.lb },
    kg: { bar: 20, plates: COMMON_PLATES.kg },
};
const DEFAULT_WEIGHT = { lb: 135, kg: 60 };

function readSettings(): Settings {
    try {
        const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
        const read = (unit: PlateUnit) => ({
            bar: isValidBar(stored[unit]?.bar) ? stored[unit].bar : DEFAULT_SETTINGS[unit].bar,
            plates: Array.isArray(stored[unit]?.plates)
                ? PLATES[unit].filter((plate) => stored[unit].plates.includes(plate))
                : DEFAULT_SETTINGS[unit].plates,
        });
        return { lb: read('lb'), kg: read('kg') };
    } catch {
        return DEFAULT_SETTINGS; // Storage is turned off, or its value is unreadable
    }
}

function saveSettings(settings: Settings): void {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
}

function isValidBar(bar: unknown): bar is number {
    return typeof bar === 'number' && bar >= 0 && bar <= MAX_LIFT_WEIGHT;
}

// e.g. [45, 45, 10] -> "2 × 45, 1 × 10"
function formatSide(side: number[]): string {
    return [...new Set(side)].map((plate) => `${side.filter((other) => other === plate).length} × ${plate}`).join(', ');
}

// Drawing of one side of the bar. The plates are also listed as text, so it's hidden from screen readers.
const BarSide = ({ side, unit }: { side: number[]; unit: PlateUnit }) => {
    const heaviest = PLATES[unit][0];
    return (
        <div aria-hidden="true" className="flex h-36 w-full flex-row items-center justify-center overflow-hidden">
            <div className="h-3 w-8 shrink-0 bg-stone-400" />
            <div className="h-7 w-2 shrink-0 bg-stone-500" />
            {side.map((plate, i) => (
                <div
                    key={i}
                    className="flex min-w-0 shrink basis-9 items-center justify-center overflow-hidden rounded-sm border border-white bg-stone-800 text-xs font-semibold text-white"
                    // Bigger plates are taller, but the smallest still fit their label
                    style={{ height: `${35 + 65 * Math.sqrt(plate / heaviest)}%` }}
                >
                    {side.length <= 10 && plate}
                </div>
            ))}
            <div className="h-4 w-12 shrink-0 rounded-r-sm bg-stone-400" />
        </div>
    );
};

// Reads the URL via useSearchParams, so it's wrapped in Suspense below
const PlateCalculator = () => {
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const { useKgs, setUseKgs } = useUnitContext();
    const unit: PlateUnit = useKgs ? 'kg' : 'lb';

    // Like '/calculator', the weight is stored & saved in the URL as pounds, whichever unit is displayed.
    // null until the user enters one, which uses a round number in the displayed unit. undefined is an empty field.
    const [enteredPounds, setEnteredPounds] = useState<number | null | undefined>(() => {
        if (!searchParams.has('weight')) return null;
        const value = parseFloat(searchParams.get('weight') ?? '');
        return value >= 0 ? value : undefined;
    });
    const weight =
        enteredPounds === null
            ? DEFAULT_WEIGHT[unit]
            : enteredPounds === undefined
              ? undefined
              : useKgs
                ? poundsToKgs(enteredPounds)
                : Math.round(enteredPounds * 100) / 100;
    const [inputKey, setInputKey] = useState(0); // Changing this re-mounts the (uncontrolled) input with the current weight

    // Loaded after the page is displayed, as the server can't read them
    const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
    const [customBar, setCustomBar] = useState({ lb: false, kg: false }); // Whether 'Other' is chosen
    useEffect(() => {
        const stored = readSettings();
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSettings(stored);
        setCustomBar({ lb: !BARS.lb.includes(stored.lb.bar), kg: !BARS.kg.includes(stored.kg.bar) });
    }, []);
    const { bar, plates } = settings[unit];

    function updateSettings(changes: Partial<Settings[PlateUnit]>) {
        const newSettings = { ...settings, [unit]: { ...settings[unit], ...changes } };
        setSettings(newSettings);
        saveSettings(newSettings);
    }

    function setWeight(value: number | undefined) {
        const pounds = value === undefined ? undefined : useKgs ? kgsToPounds(value) : value;
        setEnteredPounds(pounds);
        replaceUrl(`${pathname}?weight=${pounds ?? ''}`);
    }

    const tooHeavy = weight !== undefined && weight > MAX_LIFT_WEIGHT;
    const loads = useMemo(
        () => (weight === undefined || tooHeavy ? null : getPlateLoads(weight, bar, plates)),
        [weight, tooHeavy, bar, plates],
    );

    // The closest load is displayed. If it isn't exact, the next closest is offered too.
    let closest: PlateLoad | null = null;
    let other: PlateLoad | null = null;
    if (loads !== null && weight !== undefined) {
        const { below, above } = loads;
        const aboveIsCloser = above !== null && (below === null || above.total - weight < weight - below.total);
        [closest, other] = aboveIsCloser ? [above, below] : [below, above];
    }
    const warmUps = closest !== null ? getWarmUpSets(closest.total, bar, plates, unit) : [];
    const exact = closest !== null && closest.total === weight;

    const inputClass = 'w-full rounded-md border-2 border-black bg-white p-2 text-black';
    const labelClass = 'font-semibold sm:text-lg';

    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:max-w-3xl sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-1 flex flex-row justify-center text-xl font-semibold sm:text-2xl">Plate Calculator</h1>

            <div className="mx-4 mb-3 text-sm text-stone-600">See which plates to load on each side of the bar.</div>

            <UnitToggle falseString="Pounds" trueString="Kilograms" value={useKgs} setValue={setUseKgs} />

            <div className="grid w-full grid-cols-1 gap-2 px-4 text-left sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                    <label htmlFor="plate-weight" className={labelClass}>
                        Total weight ({unit})
                    </label>
                    <input
                        key={`${unit}-${inputKey}`}
                        type="number"
                        inputMode="decimal"
                        id="plate-weight"
                        min="0"
                        step="any"
                        defaultValue={weight ?? ''}
                        className={inputClass}
                        onChange={(e) => {
                            const value = parseFloat(e.target.value);
                            setWeight(value >= 0 ? value : undefined);
                        }}
                    />
                </div>

                <div className="flex flex-col gap-1">
                    <label htmlFor="plate-bar" className={labelClass}>
                        Bar
                    </label>
                    <div className="flex flex-row gap-2">
                        <select
                            id="plate-bar"
                            className={`${inputClass} hover:cursor-pointer`}
                            value={customBar[unit] ? 'other' : bar}
                            onChange={(e) => {
                                const isOther = e.target.value === 'other';
                                setCustomBar({ ...customBar, [unit]: isOther });
                                if (!isOther) updateSettings({ bar: Number(e.target.value) });
                            }}
                        >
                            {BARS[unit].map((option, i) => (
                                <option key={option} value={option}>
                                    {option} {unit}
                                    {i === 0 && ' (standard)'}
                                </option>
                            ))}
                            <option value="other">Other</option>
                        </select>
                        {customBar[unit] && (
                            <input
                                key={unit}
                                type="number"
                                inputMode="decimal"
                                aria-label={`Bar weight (${unit})`}
                                min="0"
                                step="any"
                                defaultValue={bar}
                                className={inputClass}
                                onChange={(e) => {
                                    const value = parseFloat(e.target.value);
                                    updateSettings({ bar: isValidBar(value) ? value : 0 });
                                }}
                            />
                        )}
                    </div>
                </div>
            </div>

            <fieldset className="mt-3 w-full px-4 text-left">
                <legend className={labelClass}>Plates you have ({unit})</legend>
                <div className="mt-1 flex flex-row flex-wrap gap-2">
                    {PLATES[unit].map((plate) => (
                        <label
                            key={plate}
                            className={`flex flex-row items-center gap-2 rounded-md border-2 border-black px-2 py-1 font-medium hover:cursor-pointer ${plates.includes(plate) ? 'bg-orange-200' : 'bg-white'}`}
                        >
                            <input
                                type="checkbox"
                                className="accent-orange-500 hover:cursor-pointer"
                                checked={plates.includes(plate)}
                                onChange={(e) =>
                                    updateSettings({
                                        plates: PLATES[unit].filter((option) =>
                                            option === plate ? e.target.checked : plates.includes(option),
                                        ),
                                    })
                                }
                            />
                            {plate}
                        </label>
                    ))}
                </div>
            </fieldset>

            {/* Result, matching '/calculator' */}
            <div className="mt-3 w-full px-4">
                <div
                    role="status"
                    className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3"
                >
                    {closest === null ? (
                        <p className="py-2 text-stone-600">
                            {tooHeavy ? `Enter a weight up to ${MAX_LIFT_WEIGHT} ${unit}.` : 'Enter a weight.'}
                        </p>
                    ) : (
                        <>
                            <div className="text-sm font-semibold text-stone-600">Each side</div>
                            <div className="text-2xl font-bold wrap-anywhere sm:text-3xl">
                                {closest.side.length === 0 ? 'No plates' : formatSide(closest.side)}
                            </div>
                            <BarSide side={closest.side} unit={unit} />
                            <div className="sm:text-lg">
                                Total: <span className="font-semibold">{`${closest.total} ${unit}`}</span>
                            </div>
                            {!exact && weight !== undefined && (
                                <div className="mt-1 text-sm">
                                    {weight < bar
                                        ? `The bar is heavier than ${weight} ${unit}.`
                                        : `These plates can't make exactly ${weight} ${unit}, so this is the closest.`}
                                    {other !== null && (
                                        <>
                                            {' '}
                                            <button
                                                type="button"
                                                className="text-blue-700 underline hover:cursor-pointer"
                                                onClick={() => {
                                                    setWeight(other.total);
                                                    setInputKey(inputKey + 1);
                                                }}
                                            >
                                                Show {`${other.total} ${unit}`}
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {warmUps.length > 0 && (
                <section aria-labelledby="warm-up" className="mt-3 w-full px-4">
                    <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                        <h2 id="warm-up" className="text-lg font-semibold sm:text-xl">
                            Warm-up Sets
                        </h2>
                        <p className="mb-2 text-sm text-stone-600">
                            A common way to build up to {closest?.total} {unit}. Change it to suit you.
                        </p>
                        <table className="w-full max-w-md text-left">
                            <thead>
                                <tr className="border-b border-black text-sm">
                                    <th scope="col" className="py-1 pr-2">
                                        Set
                                    </th>
                                    <th scope="col" className="py-1">
                                        Each side
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {warmUps.map(({ total, side, reps }) => (
                                    <tr key={total} className="border-b border-stone-300 last:border-b-0">
                                        <td className="py-1 pr-2 font-semibold whitespace-nowrap">
                                            {total} {unit} × {reps}
                                        </td>
                                        <td className="py-1">{side.length === 0 ? 'No plates' : formatSide(side)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
};

const Page = () => {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:max-w-3xl sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                </div>
            }
        >
            <PlateCalculator />
        </Suspense>
    );
};

export default Page;
