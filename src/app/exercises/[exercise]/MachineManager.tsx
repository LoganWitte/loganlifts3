'use client';

import { useId, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { checkMachineName } from '@/lib/machineChecks';
import type { Machine } from '@/lib/models';
import ActionButton from '@/app/components/ActionButton';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { useMachines } from '@/app/components/contextProviders/MachineProvider';

interface MachineManagerProps {
    onAdded: (machine: Machine) => void;
    onClose: () => void;
}

const ICON_BUTTON_CLASS =
    'shrink-0 rounded-md p-1.5 text-stone-600 hover:cursor-pointer hover:bg-stone-200 hover:text-black';

// Adds, renames & deletes the user's machines. Displayed inside a lift form, so it isn't a form itself, & Enter must not
// submit the lift.
const MachineManager = ({ onAdded, onClose }: MachineManagerProps) => {
    const id = useId();
    const { machines, addMachine, renameMachine, deleteMachine } = useMachines();

    const [name, setName] = useState('');
    const [renaming, setRenaming] = useState<Machine | null>(null); // With its new name, while it's being renamed
    const [errors, setErrors] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);

    async function handleAdd() {
        if (loading) return;
        const check = checkMachineName(name, machines ?? []);
        if (!check.status) {
            setErrors(check.errors);
            return;
        }
        setLoading(true);
        const { error, machine } = await addMachine(name);
        setLoading(false);
        setErrors(error !== undefined ? [error] : []);
        if (machine !== undefined) onAdded(machine);
    }

    async function handleRename() {
        if (loading || renaming === null) return;
        const others = (machines ?? []).filter((machine) => machine.id !== renaming.id);
        const check = checkMachineName(renaming.name, others);
        if (!check.status) {
            setErrors(check.errors);
            return;
        }
        setLoading(true);
        const { error } = await renameMachine(renaming.id, renaming.name);
        setLoading(false);
        setErrors(error !== undefined ? [error] : []);
        if (error === undefined) setRenaming(null);
    }

    async function handleDelete(machine: Machine) {
        if (loading) return;
        if (
            !window.confirm(
                `Delete "${machine.name}"? Lifts you did on it are kept, but won't say which machine it was.`,
            )
        ) {
            return;
        }
        setLoading(true);
        const { error } = await deleteMachine(machine.id);
        setLoading(false);
        setErrors(error !== undefined ? [error] : []);
    }

    // Enter does the same as the button beside the input
    function handleKeyDown(e: React.KeyboardEvent, action: () => void) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        action();
    }

    const inputClass = 'w-full min-w-0 rounded-md border-2 border-black bg-white p-2 text-black';

    return (
        <div
            role="group"
            aria-label="Your machines"
            className="flex w-full flex-col gap-2 rounded-md border-2 border-black bg-orange-50 p-3 sm:col-span-full"
        >
            <label htmlFor={`${id}-name`} className="font-semibold">
                Add a machine
            </label>
            <div className="flex flex-row items-center gap-2">
                <input
                    type="text"
                    autoFocus // Only displayed after pressing a button to write here
                    autoComplete="off"
                    id={`${id}-name`}
                    {...getErrorProps(`${id}-errors`, errors)}
                    placeholder="e.g. Hoist, or Hotel cable stack"
                    className={inputClass}
                    value={name}
                    onChange={(e) => {
                        setName(e.target.value);
                        setErrors([]);
                    }}
                    onKeyDown={(e) => handleKeyDown(e, handleAdd)}
                />
                <ActionButton
                    small
                    label="Add"
                    icon={<Plus size={16} />}
                    disabled={loading}
                    loading={loading}
                    onClick={handleAdd}
                />
            </div>
            <p className="text-xs text-stone-600">
                The same weight feels different on each machine. Only you can see these, and you can use them for any
                exercise.
            </p>

            {machines !== null && machines.length > 0 && (
                <ul className="flex max-h-60 flex-col overflow-y-auto">
                    {machines.map((machine) => (
                        <li
                            key={machine.id}
                            className="flex flex-row items-center gap-1 border-b border-stone-300 py-1 last:border-b-0"
                        >
                            {renaming?.id === machine.id ? (
                                <>
                                    <input
                                        type="text"
                                        autoFocus
                                        autoComplete="off"
                                        aria-label={`New name for ${machine.name}`}
                                        className={inputClass}
                                        value={renaming.name}
                                        onChange={(e) => {
                                            setRenaming({ ...renaming, name: e.target.value });
                                            setErrors([]);
                                        }}
                                        onKeyDown={(e) => handleKeyDown(e, handleRename)}
                                    />
                                    <button
                                        type="button"
                                        aria-label="Save name"
                                        className={ICON_BUTTON_CLASS}
                                        onClick={handleRename}
                                    >
                                        <Check size={18} />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Cancel renaming"
                                        className={ICON_BUTTON_CLASS}
                                        onClick={() => {
                                            setRenaming(null);
                                            setErrors([]);
                                        }}
                                    >
                                        <X size={18} />
                                    </button>
                                </>
                            ) : (
                                <>
                                    <span className="min-w-0 grow wrap-anywhere">{machine.name}</span>
                                    <button
                                        type="button"
                                        aria-label={`Rename ${machine.name}`}
                                        className={ICON_BUTTON_CLASS}
                                        onClick={() => {
                                            setRenaming(machine);
                                            setErrors([]);
                                        }}
                                    >
                                        <Pencil size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={`Delete ${machine.name}`}
                                        className={ICON_BUTTON_CLASS}
                                        onClick={() => handleDelete(machine)}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            <FieldErrors compact id={`${id}-errors`} errors={errors} />
            <div className="flex">
                <ActionButton
                    small
                    label="Close"
                    icon={<X size={16} />}
                    disabled={false}
                    loading={false}
                    onClick={onClose}
                />
            </div>
        </div>
    );
};

export default MachineManager;
