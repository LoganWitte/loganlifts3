'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { NotebookPen, Weight } from 'lucide-react';
import { MAX_NOTE_LENGTH, MIN_LIFT_YEAR } from '@/lib/constants';
import { kgsToPounds } from '@/lib/formulas';
import {
    calculateLiftWeight,
    canHaveWeightPerSide,
    getLiftBodyWeight,
    usesMachine,
    type LiftFieldErrors,
} from '@/lib/liftChecks';
import type { Category, Lift, LiftFields } from '@/lib/models';
import { normalizeNote } from '@/lib/noteChecks';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import MachineInputs from './MachineInputs';
import { formatWeight, toDisplayWeight } from './liftDisplay';

// Shared lift inputs (weight or added weight, body weight, reps, date / time, note), used to log new lifts
// and to edit previous lifts on '/exercises/[exercise]'.
// Like '/calculator', weights are stored as full-precision pounds regardless of the displayed unit, and
// the number inputs are uncontrolled. Changing 'resetKey' (or the unit) re-mounts them with the current values.

// Form state. Weights are in pounds. undefined is an empty field.
export type LiftFormValues = {
    weight: number | undefined; // Traditional exercises only
    addedWeight: number | undefined; // Non-traditional exercises only
    bodyWeight: number | undefined;
    reps: number | undefined;
    time: string; // 'datetime-local' input value (local time)
    // Whether the user changed the time. If not, 'originalTime' is sent, or the time it's submitted for new lifts.
    timeEdited: boolean;
    // The lift's exact time when editing, as 'time' has no seconds. Omitted for new lifts.
    originalTime?: string;
    note: string;
    notePublic: boolean;
    machineId: string | null;
    cableRatio: number | null | undefined; // null is "Not sure"
};

// The parts of a lift needed to edit it
export type EditableLift = Pick<
    Lift,
    | 'id'
    | 'weight'
    | 'addedWeight'
    | 'bodyWeight'
    | 'reps'
    | 'time'
    | 'note'
    | 'notePublic'
    | 'machineId'
    | 'cableRatio'
>;

export const EMPTY_LIFT_FIELD_ERRORS: LiftFieldErrors = {
    weight: [],
    reps: [],
    bodyWeight: [],
    addedWeight: [],
    time: [],
    note: [],
    cableRatio: [],
};

// Allowed clock drift, matching '/api/lifts/*'
const FUTURE_TIME_TOLERANCE_MS = 60 * 1000;

// Formats a date as a 'datetime-local' input value, in local time (e.g. "2026-09-29T14:05")
export function toDateTimeInputValue(date: Date): string {
    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

// Converts form state into 'LiftFields' for validation ('checkLiftFields') and API requests
export function toLiftFields(values: LiftFormValues, weightCoefficient: number | null): LiftFields {
    const traditional = weightCoefficient === null;
    const date = new Date(values.time);
    return {
        weight: traditional ? (values.weight ?? null) : null,
        reps: values.reps as number, // An empty field fails 'checkLiftReps'
        bodyWeight: values.bodyWeight ?? null,
        addedWeight: traditional ? null : (values.addedWeight ?? null),
        // Invalid input is sent as-is so 'checkLiftTime' reports it
        time: !values.timeEdited
            ? (values.originalTime ?? null)
            : Number.isNaN(date.getTime())
              ? values.time
              : date.toISOString(),
        note: values.note,
        notePublic: values.notePublic,
        machineId: values.machineId,
        cableRatio: values.cableRatio === undefined ? NaN : values.cableRatio, // An empty field fails its check
    };
}

// Converts an existing lift into form state (for editing). The lift's exact time is kept unless the user changes it.
export function fromLift(lift: EditableLift, weightCoefficient: number | null): LiftFormValues {
    const traditional = weightCoefficient === null;
    return {
        weight: traditional ? lift.weight : undefined,
        addedWeight: traditional ? undefined : (lift.addedWeight ?? 0),
        // Older bodyweight lifts may not have a body weight saved. Without calculable added weight, 'weight' is the body
        // weight they were calculated from.
        bodyWeight:
            lift.bodyWeight ??
            (!traditional && (weightCoefficient === 0 || lift.addedWeight === null) ? lift.weight : undefined),
        reps: lift.reps,
        time: toDateTimeInputValue(new Date(lift.time)),
        timeEdited: false,
        originalTime: lift.time,
        note: lift.note ?? '',
        notePublic: lift.notePublic,
        machineId: lift.machineId,
        cableRatio: lift.cableRatio,
    };
}

// The weight used for 1RM calculations (pounds), matching how '/api/lifts/*' calculates it.
// Uses the account body weight for bodyweight exercises if none was entered, like the API.
export function getFormEffectiveWeight(
    values: LiftFormValues,
    weightCoefficient: number | null,
    accountBodyWeight: number | null,
): number | undefined {
    return calculateLiftWeight(weightCoefficient, {
        weight: values.weight ?? null,
        bodyWeight: getLiftBodyWeight(weightCoefficient, values.bodyWeight ?? null, accountBodyWeight),
        addedWeight: values.addedWeight ?? null,
    });
}

// Whether the account body weight is used, as none was entered
export function usesAccountBodyWeight(
    values: LiftFormValues,
    weightCoefficient: number | null,
    accountBodyWeight: number | null,
): boolean {
    return weightCoefficient !== null && accountBodyWeight !== null && values.bodyWeight === undefined;
}

interface LiftFieldInputsProps {
    values: LiftFormValues;
    setValues: (values: LiftFormValues) => void;
    errors: LiftFieldErrors;
    setErrors: (errors: LiftFieldErrors) => void;
    weightCoefficient: number | null;
    category: Category;
    useKgs: boolean;
    // Used for bodyweight exercises if no body weight is entered (pounds)
    accountBodyWeight: number | null;
    // Changing this re-mounts the (uncontrolled) number inputs with the current values, e.g. after clearing the form
    resetKey: number;
    isSignedIn: boolean; // Notes & machines can only be saved while signed in
    showPlates?: boolean; // Whether to link to '/plates' for the weight, for exercises which use a barbell
    // Prefix for input ids, so multiple forms can be on the page at once
    idPrefix: string;
    // Called whenever any field changes, e.g. so the parent can clear its output message
    onChange?: () => void;
}

const LiftFieldInputs = ({
    values,
    setValues,
    errors,
    setErrors,
    weightCoefficient,
    category,
    useKgs,
    accountBodyWeight,
    resetKey,
    isSignedIn,
    showPlates = false,
    idPrefix,
    onChange,
}: LiftFieldInputsProps) => {
    const traditional = weightCoefficient === null;

    // Latest allowed date / time (now + clock drift tolerance). Kept in state rather than calculated each render,
    // as reading the current time during render is impure. Refreshed whenever the input is focused.
    const [maxTime, setMaxTime] = useState(() => toDateTimeInputValue(new Date(Date.now() + FUTURE_TIME_TOLERANCE_MS)));

    // Whether the user opened the empty note field. It's always open if there's a note.
    const [noteOpened, setNoteOpened] = useState(false);
    const noteLength = useMemo(() => normalizeNote(values.note).length, [values.note]);

    const unitLabel = useKgs ? '(kgs)' : '(lbs)';
    const inputKey = `${useKgs ? 'kg' : 'lb'}-${resetKey}`;

    function updateField<K extends keyof LiftFormValues>(
        key: K,
        value: LiftFormValues[K],
        extra?: Partial<LiftFormValues>,
        errorKey: string = key,
    ) {
        setValues({ ...values, [key]: value, ...extra });
        if (errorKey in errors) setErrors({ ...errors, [errorKey]: [] });
        onChange?.();
    }

    // A negative, empty, or otherwise invalid field clears the value, matching '/calculator'
    function handleWeightChange(key: 'weight' | 'addedWeight' | 'bodyWeight', raw: string) {
        const value = parseFloat(raw);
        if (isNaN(value) || value < 0) {
            updateField(key, undefined);
            return;
        }
        updateField(key, useKgs ? kgsToPounds(value) : value);
    }

    function handleRepsChange(raw: string) {
        const value = parseInt(raw);
        updateField('reps', isNaN(value) || value < 0 ? undefined : value);
    }

    // Clears invalid text left in an uncontrolled input once the user leaves it, matching '/calculator'
    function handleNumberBlur(e: React.FocusEvent<HTMLInputElement>) {
        const value = parseFloat(e.target.value);
        if (isNaN(value) || value < 0) {
            e.target.value = '';
        }
    }

    const displayed = (pounds: number | undefined) => (pounds === undefined ? '' : toDisplayWeight(pounds, useKgs));
    // What happens if body weight is left empty. It's only optional for bodyweight exercises if the account has one.
    const bodyWeightPlaceholder = traditional
        ? 'Optional'
        : accountBodyWeight !== null
          ? `${formatWeight(accountBodyWeight, useKgs)} (from account)`
          : 'Required';

    // Matches inputs elsewhere in this project (e.g. '/calculator')
    const inputClass = (hasErrors: boolean) =>
        `w-full p-2 rounded-md border-2 bg-white ${hasErrors ? 'border-red-600 text-red-700' : 'border-black text-black'}`;
    const labelClass = 'font-semibold sm:text-lg';

    return (
        <div className="grid w-full grid-cols-1 gap-x-3 gap-y-2 text-left sm:grid-cols-2">
            {isSignedIn && usesMachine(category) && (
                <MachineInputs
                    key={inputKey}
                    values={values}
                    onChange={(changes) => {
                        setValues({ ...values, ...changes });
                        setErrors({ ...errors, cableRatio: [] });
                        onChange?.();
                    }}
                    ratioErrors={errors.cableRatio}
                    category={category}
                    useKgs={useKgs}
                    idPrefix={idPrefix}
                    labelClass={labelClass}
                    inputClass={inputClass}
                />
            )}

            {traditional ? (
                <div className="flex flex-col gap-1">
                    <label htmlFor={`${idPrefix}-weight`} className={labelClass}>
                        Weight {unitLabel}
                    </label>
                    <input
                        key={inputKey}
                        type="number"
                        inputMode="decimal"
                        id={`${idPrefix}-weight`}
                        {...getErrorProps(`${idPrefix}-weight-errors`, errors.weight)}
                        min="0"
                        step="any"
                        defaultValue={displayed(values.weight)}
                        className={inputClass(errors.weight.length > 0)}
                        onChange={(e) => handleWeightChange('weight', e.target.value)}
                        onBlur={handleNumberBlur}
                    />
                    {canHaveWeightPerSide(category) && (
                        <div className="w-0 min-w-full text-xs text-stone-600">
                            If each side has its own weight, enter one side.
                        </div>
                    )}
                    <FieldErrors compact id={`${idPrefix}-weight-errors`} errors={errors.weight} />
                    {showPlates && values.weight !== undefined && values.weight > 0 && (
                        <Link
                            href={`/plates?weight=${values.weight}`}
                            className="flex w-fit flex-row items-center gap-1 text-sm font-medium underline hover:text-orange-700"
                        >
                            <Weight size={16} />
                            Plates for this weight
                        </Link>
                    )}
                </div>
            ) : (
                <div className="flex flex-col gap-1">
                    <label htmlFor={`${idPrefix}-added-weight`} className={labelClass}>
                        Added weight {unitLabel}
                    </label>
                    <input
                        key={inputKey}
                        type="number"
                        inputMode="decimal"
                        id={`${idPrefix}-added-weight`}
                        {...getErrorProps(`${idPrefix}-added-weight-errors`, errors.addedWeight)}
                        min="0"
                        step="any"
                        defaultValue={displayed(values.addedWeight)}
                        className={inputClass(errors.addedWeight.length > 0)}
                        onChange={(e) => handleWeightChange('addedWeight', e.target.value)}
                        onBlur={handleNumberBlur}
                    />
                    {weightCoefficient === 0 && (
                        <div className="w-0 min-w-full text-left text-xs text-stone-600">
                            Recorded only. Added weight isn&apos;t counted toward this exercise&apos;s 1RM.
                        </div>
                    )}
                    <FieldErrors compact id={`${idPrefix}-added-weight-errors`} errors={errors.addedWeight} />
                </div>
            )}

            <div className="flex flex-col gap-1">
                <label htmlFor={`${idPrefix}-body-weight`} className={labelClass}>
                    Body weight {unitLabel}
                </label>
                <input
                    key={inputKey}
                    type="number"
                    inputMode="decimal"
                    id={`${idPrefix}-body-weight`}
                    {...getErrorProps(`${idPrefix}-body-weight-errors`, errors.bodyWeight)}
                    min="0"
                    step="any"
                    defaultValue={displayed(values.bodyWeight)}
                    placeholder={bodyWeightPlaceholder}
                    className={inputClass(errors.bodyWeight.length > 0)}
                    onChange={(e) => handleWeightChange('bodyWeight', e.target.value)}
                    onBlur={handleNumberBlur}
                />
                <FieldErrors compact id={`${idPrefix}-body-weight-errors`} errors={errors.bodyWeight} />
            </div>

            <div className="flex flex-col gap-1">
                <label htmlFor={`${idPrefix}-reps`} className={labelClass}>
                    Reps
                </label>
                <input
                    key={inputKey}
                    type="number"
                    inputMode="numeric"
                    id={`${idPrefix}-reps`}
                    {...getErrorProps(`${idPrefix}-reps-errors`, errors.reps)}
                    min="1"
                    step="1"
                    defaultValue={values.reps ?? ''}
                    className={inputClass(errors.reps.length > 0)}
                    onChange={(e) => handleRepsChange(e.target.value)}
                    onBlur={handleNumberBlur}
                />
                <FieldErrors compact id={`${idPrefix}-reps-errors`} errors={errors.reps} />
            </div>

            <div className="flex flex-col gap-1">
                <label htmlFor={`${idPrefix}-time`} className={labelClass}>
                    Date / time
                </label>
                <input
                    type="datetime-local"
                    id={`${idPrefix}-time`}
                    {...getErrorProps(`${idPrefix}-time-errors`, errors.time)}
                    min={`${MIN_LIFT_YEAR}-01-01T00:00`}
                    max={maxTime}
                    value={values.time}
                    onFocus={() => setMaxTime(toDateTimeInputValue(new Date(Date.now() + FUTURE_TIME_TOLERANCE_MS)))}
                    className={inputClass(errors.time.length > 0)}
                    onChange={(e) => updateField('time', e.target.value, { timeEdited: true })}
                />
                <FieldErrors compact id={`${idPrefix}-time-errors`} errors={errors.time} />
            </div>

            {isSignedIn && (
                <div className="flex w-full flex-col sm:col-span-full">
                    {!noteOpened && values.note === '' ? (
                        <button
                            type="button"
                            className="flex w-fit flex-row items-center gap-1 text-sm font-medium underline hover:cursor-pointer hover:text-orange-700"
                            onClick={() => setNoteOpened(true)}
                        >
                            <NotebookPen size={16} />
                            Add a note
                        </button>
                    ) : (
                        <>
                            <label htmlFor={`${idPrefix}-note`} className={labelClass}>
                                Note
                            </label>
                            <textarea
                                rows={2}
                                id={`${idPrefix}-note`}
                                autoFocus={noteOpened && values.note === ''} // Only after pressing 'Add a note'
                                {...getErrorProps(`${idPrefix}-note-errors`, errors.note)}
                                placeholder="e.g. how it felt, or equipment used"
                                className={`${inputClass(errors.note.length > 0)} resize-y`}
                                value={values.note}
                                onFocus={() => setNoteOpened(true)} // Keeps it open if the note is cleared
                                onChange={(e) => updateField('note', e.target.value)}
                            />
                            <div
                                className={`text-right text-xs ${noteLength > MAX_NOTE_LENGTH ? 'text-red-700' : 'text-stone-600'}`}
                            >
                                {noteLength}/{MAX_NOTE_LENGTH}
                            </div>
                            <FieldErrors compact id={`${idPrefix}-note-errors`} errors={errors.note} />
                            <label className="flex w-fit flex-row items-center gap-2 text-left font-medium hover:cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="scale-125 accent-orange-500 hover:cursor-pointer"
                                    checked={values.notePublic}
                                    onChange={(e) =>
                                        // Also clears errors, as public notes have more rules
                                        updateField('notePublic', e.target.checked, undefined, 'note')
                                    }
                                />
                                Make this note public
                            </label>
                            <div className="text-left text-xs text-stone-600">
                                {values.notePublic
                                    ? 'Shown on your profile, if your profile and lifts are also public.'
                                    : 'Only you can see this note.'}
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default LiftFieldInputs;
