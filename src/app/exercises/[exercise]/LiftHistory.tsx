'use client';

import { memo, useMemo, useState } from 'react';
import { ArrowDown, Calculator, ChartLine, List, Pencil, Save, Trash2, X } from 'lucide-react';
import { usesCableRatio } from '@/lib/liftChecks';
import type { Category, Lift } from '@/lib/models';
import ActionButton from '@/app/components/ActionButton';
import LoadError from '@/app/components/LoadError';
import LiftLabels, { LIFT_LABELS_HINT } from '@/app/components/LiftLabels';
import LiftNote from '@/app/components/LiftNote';
import LiftStat from '@/app/components/LiftStat';
import ViewToggle from '@/app/components/ViewToggle';
import DeletedLiftBar from './DeletedLiftBar';
import LiftChart from './LiftChart';
import useLiftEditor from './useLiftEditor';
import { useMachineLabel, useMixKey } from './useMachineLabel';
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
    const machineLabel = useMachineLabel()(lift);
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
            {machineLabel !== null && <LiftStat label="Machine" value={machineLabel} />}
        </div>
    );
};

interface LiftRowProps {
    lift: Lift;
    isBest: boolean; // Whether this is the user's best lift for this exercise, labelled 'PR'
    isHeaviest: boolean; // Whether it's their heaviest, labelled '1RM'
    weightCoefficient: number | null;
    category: Category;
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
    isHeaviest,
    weightCoefficient,
    category,
    useKgs,
    accountBodyWeight,
    onUseInTable,
    onUpdated,
    onDeleted,
}: LiftRowProps) => {
    const editor = useLiftEditor({
        lift,
        weightCoefficient,
        category,
        useKgs,
        accountBodyWeight,
        onUpdated,
        onDeleted,
    });
    const { editing, formLoading } = editor;

    return (
        <div className="flex flex-col rounded-md border-2 border-black bg-slate-100 p-3">
            {(isBest || isHeaviest) && !editing && (
                <div className="mb-1 flex flex-row gap-1">
                    <LiftLabels isPr={isBest} isHeaviest={isHeaviest} />
                </div>
            )}
            {editing ? (
                <div className="w-full">{editor.fields}</div>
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
                            onClick={editor.handleSave}
                        />
                        <ActionButton
                            small
                            label="Cancel"
                            icon={<X size={16} />}
                            disabled={formLoading}
                            loading={false}
                            onClick={editor.cancelEditing}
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
                            onClick={editor.startEditing}
                        />
                    </>
                )}
                <ActionButton
                    small
                    label="Delete"
                    icon={<Trash2 size={16} />}
                    disabled={formLoading}
                    loading={formLoading}
                    onClick={editor.handleDelete}
                />
            </div>

            {editor.output}
        </div>
    );
};

// Displays the user's best lift (highest estimated 1RM) & heaviest weight for this exercise, or only for the machine & ratio chosen
export const PreviousBest = ({
    lift,
    heaviestLift,
    machineLabel,
    weightCoefficient,
    useKgs,
}: {
    lift: Lift | undefined; // undefined if there are none with this machine & ratio
    heaviestLift: Lift | undefined; // Often the same lift
    machineLabel: string | null; // e.g. "Hoist, 2:1"
    weightCoefficient: number | null;
    useKgs: boolean;
}) => {
    const traditional = weightCoefficient === null;
    const title = `Previous best${machineLabel !== null ? ` (${machineLabel})` : ''}`;

    // Takes up as much space as a lift, so the form below doesn't move while the user is choosing a machine
    if (lift === undefined || heaviestLift === undefined) {
        return (
            <div className="mt-3 w-full px-4">
                <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                    <div className="text-sm font-semibold wrap-anywhere text-stone-600">{title}</div>
                    <div className="text-2xl font-bold sm:text-3xl">None yet</div>
                    <div className="sm:text-lg">Your first lift sets your starting point.</div>
                    <div className="text-sm text-stone-600">Each machine has its own best.</div>
                    <div className="sm:text-lg">Heaviest weight (1RM): —</div>
                </div>
            </div>
        );
    }

    return (
        <div className="mt-3 w-full px-4">
            <div className="flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3">
                <div className="text-sm font-semibold wrap-anywhere text-stone-600">{title}</div>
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
                <div className="sm:text-lg">
                    Heaviest weight (1RM):{' '}
                    <span className="font-semibold">
                        {formatWeight(heaviestLift.weight, useKgs)} × {heaviestLift.reps}
                    </span>
                </div>
            </div>
        </div>
    );
};

// Lifts displayed at first, & added by each press of 'Show more'
const LIFTS_SHOWN = 30;

interface LiftHistoryProps {
    lifts: Lift[] | null; // Oldest first, as returned by '/api/lifts/get'. null while loading.
    bestLiftIds: Set<string>; // One for each machine & ratio
    heaviestLiftIds: Set<string>; // Also one for each
    mixKey: string; // The machine & ratio chosen in the form (see 'useMixKey')
    machineLabel: string | null; // Describes them, e.g. "Hoist, 2:1"
    error: string;
    onRetry: () => void; // Loads the lifts again after an error
    weightCoefficient: number | null;
    category: Category;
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
    bestLiftIds,
    heaviestLiftIds,
    mixKey,
    machineLabel,
    error,
    onRetry,
    weightCoefficient,
    category,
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
    // Machine & ratio chosen for the chart. Ignored after choosing another in the form ('formKey'), which the chart then follows.
    const [chosenChart, setChosenChart] = useState<{ formKey: string; key: string } | null>(null);
    // Day selected in the chart, kept while viewing the list. Ignored while the chart is for another machine.
    const [held, setHeld] = useState<{ mixKey: string; day: number } | null>(null);
    // The last lift deleted, which can be put back until the user leaves the page
    const [deletedLift, setDeletedLift] = useState<Lift | null>(null);

    function handleDeleted(lift: Lift) {
        setDeletedLift(lift);
        onDeleted(lift.id);
    }

    // A chart for every machine & ratio with lifts, as they can't be compared. Exercises which don't use them have only one.
    const getMixKey = useMixKey();
    const getMachineLabel = useMachineLabel();
    const charts = useMemo(() => {
        const byKey = new Map<string, { key: string; label: string; lifts: Lift[] }>();
        // Also the one chosen in the form, even if it has no lifts
        byKey.set(mixKey, { key: mixKey, label: machineLabel ?? 'No machine chosen', lifts: [] });
        for (const lift of lifts ?? []) {
            const key = getMixKey(category, lift);
            const chart = byKey.get(key) ?? { key, label: getMachineLabel(lift) ?? 'No machine chosen', lifts: [] };
            chart.lifts.push(lift);
            byKey.set(key, chart);
        }
        return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    }, [lifts, mixKey, machineLabel, getMixKey, getMachineLabel, category]);
    const chart =
        charts.find(({ key }) => chosenChart?.formKey === mixKey && key === chosenChart.key) ??
        charts.find(({ key }) => key === mixKey)!;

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
                            ? `Your best estimated 1RM each day${charts.length === 1 && machineLabel !== null ? ` (${machineLabel})` : ''}${weightCoefficient === null ? '' : ', including body weight'}. Select a day to keep it shown, and use it in the table above.`
                            : `Newest first. Use a lift in the table above, or edit / delete it. ${LIFT_LABELS_HINT}`}
                    </div>

                    {deletedLift !== null && (
                        <DeletedLiftBar
                            key={deletedLift.id}
                            lift={deletedLift}
                            exerciseId={deletedLift.exerciseId}
                            weightCoefficient={weightCoefficient}
                            useKgs={useKgs}
                            onRestored={(lift) => {
                                setDeletedLift(null);
                                onUpdated(lift, false);
                            }}
                        />
                    )}

                    {showChart && charts.length > 1 && (
                        <div className="mb-2 flex w-full max-w-sm flex-col items-start gap-1">
                            <label htmlFor="chart-machine" className="font-semibold">
                                Show chart for
                            </label>
                            <select
                                id="chart-machine"
                                className="w-full rounded-md border-2 border-black bg-white p-2 hover:cursor-pointer"
                                value={chart.key}
                                onChange={(e) => setChosenChart({ formKey: mixKey, key: e.target.value })}
                            >
                                {charts.map(({ key, label, lifts }) => (
                                    <option key={key} value={key}>
                                        {label} ({lifts.length} {lifts.length === 1 ? 'lift' : 'lifts'})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    {showChart && chart.lifts.length === 0 && (
                        <p className="w-full border-2 border-black p-2 py-4 text-center text-sm text-stone-600">
                            No lifts with this machine{usesCableRatio(category) && ' and ratio'} yet. Choose another
                            above to see its chart.
                        </p>
                    )}
                    {showChart && chart.lifts.length > 0 && (
                        <LiftChart
                            key={chart.key}
                            lifts={chart.lifts}
                            weightCoefficient={weightCoefficient}
                            useKgs={useKgs}
                            heldDay={held?.mixKey === chart.key ? held.day : null}
                            onHold={(day, lift) => {
                                setHeld({ mixKey: chart.key, day });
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
                                        isBest={bestLiftIds.has(lift.id)}
                                        isHeaviest={heaviestLiftIds.has(lift.id)}
                                        weightCoefficient={weightCoefficient}
                                        category={category}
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
