'use client';

import { memo, useState } from 'react';
import { ArrowDown, Calculator, ChartLine, List, Pencil, Save, Trash2, Undo2, X } from 'lucide-react';
import { checkLiftFields, checkCalculatedWeight, type LiftFieldErrors } from '@/lib/liftChecks';
import { fetchJson } from '@/lib/fetchJson';
import type { Lift } from '@/lib/models';
import ActionButton from '@/app/components/ActionButton';
import LoadError from '@/app/components/LoadError';
import LiftNote from '@/app/components/LiftNote';
import LiftStat from '@/app/components/LiftStat';
import StatusLabel from '@/app/components/StatusLabel';
import ViewToggle from '@/app/components/ViewToggle';
import LiftChart from './LiftChart';
import LiftFieldInputs, {
    EMPTY_LIFT_FIELD_ERRORS,
    fromLift,
    getFormEffectiveWeight,
    toLiftFields,
    type LiftFormValues,
} from './LiftFieldInputs';
import { formatLiftTime, formatWeight } from './liftDisplay';

// Values displayed for every lift: time, body weight, (added weight), weight, reps, 1RM
const LiftStats = ({
    lift,
    weightCoefficient,
    useKgs,
}: {
    lift: Lift;
    weightCoefficient: number | null;
    useKgs: boolean;
}) => {
    const traditional = weightCoefficient === null;
    return (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-left sm:grid-cols-3">
            <LiftStat label="Time" value={formatLiftTime(lift.time)} />
            <LiftStat
                label="Body weight"
                value={lift.bodyWeight !== null ? formatWeight(lift.bodyWeight, useKgs) : '—'}
            />
            {!traditional && (
                <LiftStat
                    label="Added weight"
                    value={lift.addedWeight !== null ? formatWeight(lift.addedWeight, useKgs) : '—'}
                />
            )}
            <LiftStat label={traditional ? 'Weight' : 'Equivalent weight'} value={formatWeight(lift.weight, useKgs)} />
            <LiftStat label="Reps" value={String(lift.reps)} />
            <LiftStat label="Estimated 1RM" value={formatWeight(lift.oneRepMax, useKgs)} />
        </div>
    );
};

interface LiftRowProps {
    lift: Lift;
    isBest: boolean; // Whether this is the user's best lift for this exercise, labelled 'PR'
    weightCoefficient: number | null;
    useKgs: boolean;
    accountBodyWeight: number | null;
    onUseInTable: (lift: Lift) => void;
    onUpdated: (lift: Lift, bodyWeightUpdated: boolean) => void;
    onDeleted: (lift: Lift) => void;
}

// A single previous lift, which can be used in the rep table, edited, or deleted
const LiftRow = ({
    lift,
    isBest,
    weightCoefficient,
    useKgs,
    accountBodyWeight,
    onUseInTable,
    onUpdated,
    onDeleted,
}: LiftRowProps) => {
    // Form inputs
    const [editing, setEditing] = useState(false);
    const [values, setValues] = useState<LiftFormValues>(() => fromLift(lift, weightCoefficient));
    const [resetKey, setResetKey] = useState(0);

    // Form outputs
    const [fieldErrors, setFieldErrors] = useState<LiftFieldErrors>(EMPTY_LIFT_FIELD_ERRORS);
    const [output, setOutput] = useState<string[]>([]);
    const [outputColor, setOutputColor] = useState<'black' | 'red' | 'green'>('black');
    const [formLoading, setFormLoading] = useState(false);

    function clearOutput() {
        setOutput([]);
        setOutputColor('black');
    }

    function startEditing() {
        setValues(fromLift(lift, weightCoefficient));
        setResetKey(resetKey + 1);
        setFieldErrors(EMPTY_LIFT_FIELD_ERRORS);
        clearOutput();
        setEditing(true);
    }

    function cancelEditing() {
        setFieldErrors(EMPTY_LIFT_FIELD_ERRORS);
        clearOutput();
        setEditing(false);
    }

    async function handleSave() {
        document.body.style.cursor = 'wait';
        setFormLoading(true);

        // Clears output fields
        clearOutput();
        setFieldErrors(EMPTY_LIFT_FIELD_ERRORS);

        // Checks validity of input fields, then the calculated weight
        const fields = toLiftFields(values, weightCoefficient);
        const fieldsCheck = checkLiftFields(fields, weightCoefficient, useKgs);
        const weightCheck = checkCalculatedWeight(
            getFormEffectiveWeight(values, weightCoefficient, accountBodyWeight),
            weightCoefficient,
            useKgs,
        );

        if (!fieldsCheck.status || !weightCheck.status) {
            setFieldErrors(
                !fieldsCheck.status ? fieldsCheck.errors : { ...EMPTY_LIFT_FIELD_ERRORS, ...weightCheck.errors },
            );
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        }

        // Updates lift using '/api/lifts/update' endpoint
        const result = await fetchJson('/api/lifts/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: lift.id,
                ...fields,
            }),
        });

        // Displays error / success from above endpoint
        const data = result.data;
        if (!result.ok) {
            if (data.details) {
                setFieldErrors({ ...EMPTY_LIFT_FIELD_ERRORS, ...data.details });
            }
            setOutput([data.error ?? 'Something went wrong. Try again later.']);
            setOutputColor('red');
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        } else {
            setOutput(['Lift updated.' + (data.bodyWeightUpdated ? ' Your account body weight was updated.' : '')]);
            setOutputColor('green');
            setEditing(false);
            document.body.style.cursor = 'default';
            setFormLoading(false);
            onUpdated(data.lift, data.bodyWeightUpdated === true);
            return;
        }
    }

    // Not confirmed first, as it can be undone
    async function handleDelete() {
        document.body.style.cursor = 'wait';
        setFormLoading(true);
        clearOutput();

        // Deletes lift using '/api/lifts/delete' endpoint
        const result = await fetchJson('/api/lifts/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: lift.id }),
        });

        const data = result.data;
        document.body.style.cursor = 'default';
        setFormLoading(false);

        // 404 if it was already deleted, e.g. the last response was lost
        if (!result.ok && result.status !== 404) {
            setOutput([data.error ?? 'Something went wrong. Try again later.']);
            setOutputColor('red');
            return;
        }

        onDeleted(lift);
    }

    return (
        <div className="flex flex-col rounded-md border-2 border-black bg-slate-100 p-3">
            {isBest && !editing && (
                <div className="mb-1 flex flex-row">
                    <StatusLabel label="PR" color="orange" />
                </div>
            )}
            {editing ? (
                <div className="w-full">
                    <LiftFieldInputs
                        values={values}
                        setValues={setValues}
                        errors={fieldErrors}
                        setErrors={setFieldErrors}
                        weightCoefficient={weightCoefficient}
                        useKgs={useKgs}
                        accountBodyWeight={accountBodyWeight}
                        resetKey={resetKey}
                        showNote
                        idPrefix={`edit-${lift.id}`}
                        onChange={clearOutput}
                    />
                </div>
            ) : (
                <>
                    <LiftStats lift={lift} weightCoefficient={weightCoefficient} useKgs={useKgs} />
                    {lift.note !== null && (
                        <LiftNote note={lift.note} visibility={lift.notePublic ? 'Public' : 'Private'} />
                    )}
                </>
            )}

            <div className="mt-2 flex flex-row flex-wrap gap-2">
                {editing ? (
                    <>
                        <ActionButton
                            small
                            label="Save"
                            icon={<Save size={16} />}
                            disabled={formLoading}
                            loading={formLoading}
                            onClick={handleSave}
                        />
                        <ActionButton
                            small
                            label="Cancel"
                            icon={<X size={16} />}
                            disabled={formLoading}
                            loading={false}
                            onClick={cancelEditing}
                        />
                    </>
                ) : (
                    <>
                        <ActionButton
                            small
                            label="Use in table"
                            icon={<Calculator size={16} />}
                            disabled={formLoading}
                            loading={false}
                            onClick={() => onUseInTable(lift)}
                        />
                        <ActionButton
                            small
                            label="Edit"
                            icon={<Pencil size={16} />}
                            disabled={formLoading}
                            loading={false}
                            onClick={startEditing}
                        />
                    </>
                )}
                <ActionButton
                    small
                    label="Delete"
                    icon={<Trash2 size={16} />}
                    disabled={formLoading}
                    loading={formLoading}
                    onClick={handleDelete}
                />
            </div>

            {output.length > 0 && (
                <div role="alert" className="w-full">
                    <ul
                        className={`mt-1 flex w-full list-disc flex-col items-start text-sm ${outputColor === 'red' ? 'text-red-700' : outputColor === 'green' ? 'text-green-800' : 'text-black'}`}
                    >
                        {output.map((line, i) => {
                            return (
                                <li key={i} className="ml-5 text-left">
                                    {line}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
};

// Displays the user's best lift (highest estimated 1RM) for this exercise
export const PreviousBest = ({
    lift,
    weightCoefficient,
    useKgs,
}: {
    lift: Lift;
    weightCoefficient: number | null;
    useKgs: boolean;
}) => {
    const traditional = weightCoefficient === null;
    return (
        <div className="mt-3 w-full px-4">
            <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                <div className="text-sm font-semibold text-stone-600">Previous best</div>
                <div className="text-2xl font-bold sm:text-3xl">
                    {!traditional && <span className="mr-1 text-base font-normal sm:text-lg">Equivalent to</span>}
                    {formatWeight(lift.weight, useKgs)} × {lift.reps}
                </div>
                <div className="sm:text-lg">
                    Estimated 1RM: <span className="font-semibold">{formatWeight(lift.oneRepMax, useKgs)}</span>
                </div>
                {!traditional && (lift.bodyWeight !== null || lift.addedWeight !== null) && (
                    <div className="text-sm text-stone-600">
                        {lift.bodyWeight !== null && `Body weight ${formatWeight(lift.bodyWeight, useKgs)}`}
                        {lift.bodyWeight !== null && lift.addedWeight !== null && ', '}
                        {lift.addedWeight !== null && `+${formatWeight(lift.addedWeight, useKgs)} added`}
                    </div>
                )}
                <div className="text-sm text-stone-600">{formatLiftTime(lift.time)}</div>
            </div>
        </div>
    );
};

// Lifts displayed at first, & added by each press of 'Show more'
const LIFTS_SHOWN = 30;

interface LiftHistoryProps {
    lifts: Lift[] | null; // Oldest first, as returned by '/api/lifts/get'. null while loading.
    bestLiftId: string | undefined;
    error: string;
    onRetry: () => void; // Loads the lifts again after an error
    weightCoefficient: number | null;
    useKgs: boolean;
    accountBodyWeight: number | null;
    onUseInTable: (lift: Lift) => void;
    onSelectInChart: (lift: Lift) => void; // Also uses the lift in the table, without scrolling to it
    onUpdated: (lift: Lift, bodyWeightUpdated: boolean) => void;
    onDeleted: (id: string) => void;
}

// Collapsible list of the user's previous lifts for this exercise, newest first, or a chart of their progress.
// Only re-renders when its props change ('memo'), so a long list doesn't slow down typing in the log form.
const LiftHistory = memo(function LiftHistory({
    lifts,
    bestLiftId,
    error,
    onRetry,
    weightCoefficient,
    useKgs,
    accountBodyWeight,
    onUseInTable,
    onSelectInChart,
    onUpdated,
    onDeleted,
}: LiftHistoryProps) {
    const [expanded, setExpanded] = useState(true);
    const [shownCount, setShownCount] = useState(LIFTS_SHOWN);
    const [view, setView] = useState<'list' | 'chart'>('list');
    const [heldDay, setHeldDay] = useState<number | null>(null); // Day selected in the chart, kept while viewing the list
    // The last lift deleted, which can be put back until the user leaves the page
    const [deletedLift, setDeletedLift] = useState<Lift | null>(null);
    const [restoring, setRestoring] = useState(false);
    const [restoreError, setRestoreError] = useState('');

    function handleDeleted(lift: Lift) {
        setDeletedLift(lift);
        setRestoreError('');
        onDeleted(lift.id);
    }

    async function handleRestore() {
        if (deletedLift === null || restoring) return;
        setRestoring(true);
        setRestoreError('');

        // Logs the lift again with the same id, using '/api/lifts/create' endpoint
        const { ok, data } = await fetchJson('/api/lifts/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: deletedLift.id,
                isRestore: true,
                exerciseId: deletedLift.exerciseId,
                ...toLiftFields(fromLift(deletedLift, weightCoefficient), weightCoefficient),
            }),
        });
        setRestoring(false);

        if (!ok) {
            setRestoreError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        setDeletedLift(null);
        onUpdated(data.lift, false);
    }

    const hasLifts = lifts !== null && lifts.length > 0;
    const showChart = hasLifts && view === 'chart';

    return (
        <div className="mt-3 mb-2 w-full px-4">
            <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                {/* Matches 'Equivalent Lifts' */}
                <h2>
                    <button
                        type="button"
                        aria-expanded={expanded}
                        className="flex items-center rounded-md px-2 py-1 text-lg font-semibold hover:cursor-pointer hover:bg-stone-200 sm:text-xl"
                        onClick={() => setExpanded(!expanded)}
                    >
                        Previous Lifts{lifts !== null && ` (${lifts.length})`}
                        <ArrowDown
                            className={`ml-1 transition-[rotate] duration-300 ease-in-out ${expanded && '-rotate-180'}`}
                        />
                    </button>
                </h2>

                {/* Hidden rather than unmounted while closed, so edits in progress aren't lost */}
                <div className={`w-full flex-col items-center ${expanded ? 'flex' : 'hidden'}`}>
                    {hasLifts && (
                        <ViewToggle
                            label="View lifts as"
                            options={[
                                { value: 'list', label: 'List', icon: <List size={18} /> },
                                { value: 'chart', label: 'Chart', icon: <ChartLine size={18} /> },
                            ]}
                            value={view}
                            setValue={setView}
                        />
                    )}

                    <div className="my-2 text-sm text-stone-600">
                        {showChart
                            ? `Your best estimated 1RM each day${weightCoefficient === null ? '' : ', including body weight'}. Select a day to keep it shown, and use it in the table above.`
                            : 'Newest first. Use a lift in the table above, or edit / delete it.'}
                    </div>

                    {deletedLift !== null && (
                        <div
                            role="status"
                            className="mb-2 flex w-full flex-row flex-wrap items-center justify-between gap-2 rounded-md border-2 border-black bg-orange-100 px-3 py-1 text-left text-sm"
                        >
                            <span>
                                Deleted {formatWeight(deletedLift.weight, useKgs)} × {deletedLift.reps},{' '}
                                {formatLiftTime(deletedLift.time)}.
                                {restoreError !== '' && <span className="block text-red-700">{restoreError}</span>}
                            </span>
                            <button
                                type="button"
                                className={`flex flex-row items-center gap-1 rounded-md px-2 py-1 font-medium underline hover:bg-orange-200 ${restoring ? 'hover:cursor-wait' : 'hover:cursor-pointer'}`}
                                onClick={handleRestore}
                            >
                                <Undo2 size={16} />
                                Undo
                            </button>
                        </div>
                    )}

                    {showChart && (
                        <LiftChart
                            lifts={lifts}
                            weightCoefficient={weightCoefficient}
                            useKgs={useKgs}
                            heldDay={heldDay}
                            onHold={(day, lift) => {
                                setHeldDay(day);
                                onSelectInChart(lift);
                            }}
                        />
                    )}

                    {/* Also hidden rather than unmounted, for the same reason */}
                    <div
                        className={`max-h-128 w-full flex-col gap-2 overflow-y-auto border-2 border-black p-2 ${showChart ? 'hidden' : 'flex'}`}
                    >
                        {error !== '' ? (
                            <LoadError error={error} onRetry={onRetry} />
                        ) : lifts === null ? (
                            <p className="py-2 text-center text-sm text-stone-600">Loading lifts...</p>
                        ) : lifts.length === 0 ? (
                            <p className="py-2 text-center text-sm text-stone-600">No lifts logged yet.</p>
                        ) : (
                            [...lifts]
                                .reverse()
                                .slice(0, shownCount)
                                .map((lift) => (
                                    <LiftRow
                                        key={lift.id}
                                        lift={lift}
                                        isBest={lift.id === bestLiftId}
                                        weightCoefficient={weightCoefficient}
                                        useKgs={useKgs}
                                        accountBodyWeight={accountBodyWeight}
                                        onUseInTable={onUseInTable}
                                        onUpdated={onUpdated}
                                        onDeleted={handleDeleted}
                                    />
                                ))
                        )}
                        {lifts !== null && lifts.length > shownCount && (
                            <button
                                type="button"
                                className="py-1 text-sm text-blue-700 underline hover:cursor-pointer hover:underline sm:no-underline"
                                onClick={() => setShownCount(shownCount + LIFTS_SHOWN)}
                            >
                                Show more ({lifts.length - shownCount} older)
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
});

export default LiftHistory;
