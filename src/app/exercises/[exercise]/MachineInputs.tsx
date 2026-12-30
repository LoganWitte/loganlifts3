'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { MAX_CABLE_RATIO } from '@/lib/constants';
import { usesCableRatio } from '@/lib/liftChecks';
import type { Category } from '@/lib/models';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { useMachines } from '@/app/components/contextProviders/MachineProvider';
import MachineManager from './MachineManager';
import type { LiftFormValues } from './LiftFieldInputs';
import { toDisplayWeight } from './liftDisplay';

const COMMON_RATIOS = [1, 2]; // Any other is typed by the user

interface MachineInputsProps {
    values: LiftFormValues;
    onChange: (values: Partial<LiftFormValues>) => void;
    ratioErrors: string[];
    category: Category;
    useKgs: boolean;
    idPrefix: string;
    labelClass: string;
    inputClass: (hasErrors: boolean) => string;
}

// Which machine was used, & for cables, the ratio of its pulleys. Both are optional.
// Displayed as cells of the grid in 'LiftFieldInputs'.
const MachineInputs = (props: MachineInputsProps) => {
    const { values, onChange, ratioErrors, category, useKgs, idPrefix, labelClass, inputClass } = props;
    const { machines } = useMachines();
    const [managing, setManaging] = useState(false);

    const { machineId, cableRatio, weight } = values;
    const hasMachines = machines !== null && machines.length > 0;

    // Kept open while the user is typing a ratio, even if it's empty or a common one
    const [typingRatio, setTypingRatio] = useState(false);
    const isOtherRatio =
        typingRatio || cableRatio === undefined || (cableRatio !== null && !COMMON_RATIOS.includes(cableRatio));
    const feltWeight =
        weight !== undefined && weight > 0 && cableRatio !== undefined && cableRatio !== null && cableRatio > 1
            ? Math.round((toDisplayWeight(weight, useKgs) / cableRatio) * 10) / 10
            : null;

    return (
        <>
            <div className={`flex flex-col gap-1 ${usesCableRatio(category) ? '' : 'sm:col-span-full'}`}>
                {hasMachines && (
                    <>
                        <label htmlFor={`${idPrefix}-machine`} className={labelClass}>
                            Machine
                        </label>
                        <select
                            id={`${idPrefix}-machine`}
                            className={`${inputClass(false)} hover:cursor-pointer`}
                            // One which was deleted is displayed (& saved) as no machine
                            value={machines.some((machine) => machine.id === machineId) ? machineId! : ''}
                            onChange={(e) => onChange({ machineId: e.target.value || null })}
                        >
                            <option value="">No machine chosen</option>
                            {machines.map((machine) => (
                                <option key={machine.id} value={machine.id}>
                                    {machine.name}
                                </option>
                            ))}
                        </select>
                    </>
                )}
                {!managing && (
                    <button
                        type="button"
                        disabled={machines === null}
                        className="flex w-fit flex-row items-center gap-1 text-sm font-medium underline hover:cursor-pointer hover:text-orange-700 disabled:opacity-50"
                        onClick={() => setManaging(true)}
                    >
                        <Plus size={16} />
                        {hasMachines ? 'Add or edit machines' : 'Add a machine'}
                    </button>
                )}
            </div>

            {usesCableRatio(category) && (
                <div className="flex flex-col gap-1">
                    <label htmlFor={`${idPrefix}-ratio`} className={labelClass}>
                        Pulley ratio
                    </label>
                    <div className="flex flex-row items-center gap-2">
                        <select
                            id={`${idPrefix}-ratio`}
                            className={`${inputClass(false)} hover:cursor-pointer`}
                            value={isOtherRatio ? 'other' : (cableRatio ?? '')}
                            onChange={(e) => {
                                const isOther = e.target.value === 'other';
                                setTypingRatio(isOther);
                                const ratio = e.target.value === '' ? null : Number(e.target.value);
                                onChange({ cableRatio: isOther ? undefined : ratio });
                            }}
                        >
                            <option value="">Not sure</option>
                            {COMMON_RATIOS.map((ratio) => (
                                <option key={ratio} value={ratio}>
                                    {ratio}:1
                                </option>
                            ))}
                            <option value="other">Other</option>
                        </select>
                        {isOtherRatio && (
                            <span className="flex w-full flex-row items-center gap-1 font-semibold">
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    aria-label="Ratio to 1"
                                    {...getErrorProps(`${idPrefix}-ratio-errors`, ratioErrors)}
                                    min="1"
                                    max={MAX_CABLE_RATIO}
                                    step="any"
                                    placeholder="e.g. 4"
                                    defaultValue={cableRatio ?? ''}
                                    className={inputClass(ratioErrors.length > 0)}
                                    onFocus={() => setTypingRatio(true)}
                                    onChange={(e) => {
                                        const ratio = parseFloat(e.target.value);
                                        onChange({ cableRatio: Number.isNaN(ratio) ? undefined : ratio });
                                    }}
                                />
                                :1
                            </span>
                        )}
                    </div>
                    <FieldErrors compact id={`${idPrefix}-ratio-errors`} errors={ratioErrors} />
                    {feltWeight !== null && (
                        <div className="text-xs text-stone-600">
                            Feels like about {feltWeight} {useKgs ? 'kg' : 'lb'}. Still enter the number on the stack.
                        </div>
                    )}
                </div>
            )}

            {managing && (
                <MachineManager
                    onAdded={(machine) => {
                        onChange({ machineId: machine.id });
                        setManaging(false);
                    }}
                    onClose={() => setManaging(false)}
                />
            )}
        </>
    );
};

export default MachineInputs;
