// Creates a spreadsheet (CSV) of the user's lifts, for them to download

import { poundsToKgs } from '@/lib/formulas';
import type { AccountExport } from '@/lib/models';

// Text starting with these can be run as a formula by spreadsheet apps, so an apostrophe is added to stop that
const FORMULA_START = /^[=+\-@\t\r]/;

function toCell(value: string | number | null): string {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    const text = FORMULA_START.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const pad = (value: number) => String(value).padStart(2, '0');

// Dates & times are in the user's time zone, in a format spreadsheet apps recognize
export function buildLiftsCsv(lifts: AccountExport['lifts'], useKgs: boolean): string {
    const unit = useKgs ? 'kg' : 'lb';
    const toWeight = (pounds: number | null) =>
        pounds === null ? null : useKgs ? poundsToKgs(pounds) : Math.round(pounds * 100) / 100;

    const header = [
        'Date',
        'Time',
        'Exercise',
        `Weight (${unit})`,
        'Reps',
        `Estimated 1RM (${unit})`,
        `Body weight (${unit})`,
        `Added weight (${unit})`,
        'Machine',
        'Cable ratio (to 1)', // Only a number, as spreadsheet apps read "2:1" as a time
        'Note',
    ];
    const rows = lifts.map((lift) => {
        const time = new Date(lift.time);
        return [
            `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`,
            `${pad(time.getHours())}:${pad(time.getMinutes())}`,
            lift.exercise,
            toWeight(lift.weight),
            lift.reps,
            toWeight(lift.oneRepMax),
            toWeight(lift.bodyWeight),
            toWeight(lift.addedWeight),
            lift.machine,
            lift.cableRatio,
            lift.note,
        ];
    });

    // The first character tells Excel that the file is UTF-8, so accents are displayed correctly
    return '\uFEFF' + [header, ...rows].map((row) => row.map(toCell).join(',')).join('\r\n') + '\r\n';
}
