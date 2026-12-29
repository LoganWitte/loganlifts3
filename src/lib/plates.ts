// Works out which plates to load on a bar. All weights here are in the displayed unit, as plates come in whole pounds or
// kilograms, so converting them wouldn't give real plates.

// Heaviest first
export const PLATES = {
    lb: [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25],
    kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5],
};
export const COMMON_PLATES = {
    lb: [45, 35, 25, 10, 5, 2.5],
    kg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
export const BARS = {
    lb: [45, 35, 15],
    kg: [20, 15, 10],
};

export type PlateUnit = keyof typeof PLATES;

export type PlateLoad = {
    total: number; // Including the bar
    side: number[]; // Plates on each side, heaviest first
};

// Every plate is a multiple of this, so weights can be counted in whole steps
const STEP = 0.25;

// Returns the heaviest load up to 'target', & the lightest over it (null if it's exact). Each uses the fewest plates possible,
// from any number of pairs of 'plates'. The first is null if 'target' is under the weight of the bar.
export function getPlateLoads(
    target: number,
    bar: number,
    plates: number[],
): { below: PlateLoad | null; above: PlateLoad | null } {
    const sideTarget = (target - bar) / 2 / STEP;
    if (sideTarget < 0) return { below: null, above: { total: bar, side: [] } };

    // The next load is never further away than the lightest plate
    const sizes = [...plates].sort((a, b) => b - a).map((plate) => Math.round(plate / STEP));
    const max = Math.ceil(sideTarget) + (sizes.at(-1) ?? 0);

    // The fewest plates which make each weight, & the last one added. Choosing the biggest plate which fits isn't enough,
    // e.g. 50 can only be made from 35s & 25s using two 25s.
    const count: number[] = Array(max + 1).fill(Infinity);
    const lastPlate: number[] = Array(max + 1).fill(0);
    count[0] = 0;
    for (let weight = 1; weight <= max; weight++) {
        for (const size of sizes) {
            if (size <= weight && count[weight - size] + 1 < count[weight]) {
                count[weight] = count[weight - size] + 1;
                lastPlate[weight] = size;
            }
        }
    }

    function toLoad(weight: number): PlateLoad {
        const side: number[] = [];
        for (let left = weight; left > 0; left -= lastPlate[left]) side.push(lastPlate[left] * STEP);
        return { total: Math.round((bar + weight * STEP * 2) * 100) / 100, side: side.sort((a, b) => b - a) };
    }

    // Allows for decimals not being exact, e.g. 0.1 + 0.2
    let below = Math.floor(sideTarget + 1e-6);
    while (count[below] === Infinity) below--;
    if (Math.abs(below - sideTarget) < 1e-6) return { below: toLoad(below), above: null };

    let above = below + 1;
    while (above <= max && count[above] === Infinity) above++;
    return { below: toLoad(below), above: above <= max ? toLoad(above) : null };
}

export type WarmUpSet = PlateLoad & { reps: number };

// Lighter sets before the user's main one: a common way to warm up, starting with the empty bar
const WARM_UPS = [
    { percent: 0, reps: 10 },
    { percent: 40, reps: 5 },
    { percent: 60, reps: 3 },
    { percent: 80, reps: 2 },
];
// Smaller plates aren't worth changing between warm-ups
const MIN_WARM_UP_PLATE = { lb: 5, kg: 2.5 };

// Returns the sets to do before 'target', lightest first, using the closest weights which can be loaded. Sets are left out if
// they'd repeat another, so there are fewer for light weights, & none if 'target' is no more than the bar.
export function getWarmUpSets(target: number, bar: number, plates: number[], unit: PlateUnit): WarmUpSet[] {
    const bigPlates = plates.filter((plate) => plate >= MIN_WARM_UP_PLATE[unit]);
    const sets: WarmUpSet[] = [];
    for (const { percent, reps } of WARM_UPS) {
        const weight = Math.max((target * percent) / 100, bar);
        const { below, above } = getPlateLoads(weight, bar, bigPlates);
        // If they're equally close, the one with fewer plates
        const getDistance = (load: PlateLoad) => Math.abs(load.total - weight) + load.side.length / 1000;
        const load = below === null || (above !== null && getDistance(above) < getDistance(below)) ? above : below;
        if (load === null || load.total >= target || load.total <= (sets.at(-1)?.total ?? 0)) continue;
        sets.push({ ...load, reps });
    }
    return sets;
}
