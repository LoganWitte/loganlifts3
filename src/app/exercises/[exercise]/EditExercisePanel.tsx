'use client';

import { useState } from 'react';
import { Pencil, Save, Trash2, X } from 'lucide-react';
import { checkExerciseFields, type ExerciseFieldErrors } from '@/lib/exerciseChecks';
import { fetchJson } from '@/lib/fetchJson';
import type { Exercise } from '@/lib/models';
import ExerciseForm, {
    EMPTY_EXERCISE_FIELD_ERRORS,
    fromExercise,
    toExerciseFields,
    type ExerciseFormValues,
} from '../ExerciseForm';

interface EditExercisePanelProps {
    exercise: Exercise;
    // Number of the user's lifts for this exercise (for the delete warning). null if not loaded.
    liftCount: number | null;
    onUpdated: (exercise: Exercise) => void;
    onDeleted: () => void;
}

// Edit & delete controls for the user's own exercises
const EditExercisePanel = ({ exercise, liftCount, onUpdated, onDeleted }: EditExercisePanelProps) => {
    // Form inputs
    const [editing, setEditing] = useState(false);
    const [values, setValues] = useState<ExerciseFormValues>(() => fromExercise(exercise));
    const [suggest, setSuggest] = useState(exercise.isSuggested);

    // Form outputs
    const [fieldErrors, setFieldErrors] = useState<ExerciseFieldErrors>(EMPTY_EXERCISE_FIELD_ERRORS);
    const [output, setOutput] = useState<string[]>([]);
    const [outputColor, setOutputColor] = useState<'black' | 'red' | 'green'>('black');
    const [formLoading, setFormLoading] = useState(false);

    function clearOutput() {
        setOutput([]);
        setOutputColor('black');
    }

    function startEditing() {
        setValues(fromExercise(exercise));
        setSuggest(exercise.isSuggested);
        setFieldErrors(EMPTY_EXERCISE_FIELD_ERRORS);
        clearOutput();
        setEditing(true);
    }

    function cancelEditing() {
        setFieldErrors(EMPTY_EXERCISE_FIELD_ERRORS);
        clearOutput();
        setEditing(false);
    }

    // Form submit handler
    async function handleUpdateSubmit() {
        document.body.style.cursor = 'wait';
        setFormLoading(true);

        // Clears output fields
        clearOutput();
        setFieldErrors(EMPTY_EXERCISE_FIELD_ERRORS);

        // Checks validity of input fields
        const fields = toExerciseFields(values);
        const fieldsCheck = checkExerciseFields(fields);

        if (!fieldsCheck.status) {
            setFieldErrors(fieldsCheck.errors);
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        }

        // Updates exercise using '/api/exercises/update' endpoint
        // Rejected exercises can't be suggested again, so 'isSuggested' is left unchanged for them
        const result = await fetchJson('/api/exercises/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: exercise.id,
                ...fields,
                ...(exercise.isRejected ? {} : { isSuggested: suggest }),
            }),
        });

        // Displays error / success from above endpoint
        const data = result.data;
        if (!result.ok) {
            if (data.details) {
                setFieldErrors({ ...EMPTY_EXERCISE_FIELD_ERRORS, ...data.details });
            }
            setOutput([data.error ?? 'Something went wrong. Try again later.']);
            setOutputColor('red');
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        } else {
            setOutput(['Exercise updated.', ...(data.notice !== undefined ? [data.notice] : [])]); // Reached the limit of suggestions
            setOutputColor('green');
            setEditing(false);
            document.body.style.cursor = 'default';
            setFormLoading(false);
            onUpdated(data.exercise); // Redirects to the new URL if the name changed
            return;
        }
    }

    async function handleDelete() {
        const lifts = liftCount === null ? 'all of your lifts' : `your ${liftCount} lift${liftCount === 1 ? '' : 's'}`;
        const confirmed = window.confirm(
            `Are you sure you would like to delete "${exercise.name}"? This also deletes ${lifts} logged with it. This action is permanent.`,
        );
        if (!confirmed) return;

        document.body.style.cursor = 'wait';
        setFormLoading(true);
        clearOutput();

        // Deletes exercise using '/api/exercises/delete' endpoint
        const result = await fetchJson('/api/exercises/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: exercise.id }),
        });

        const data = result.data;
        document.body.style.cursor = 'default';
        setFormLoading(false);

        if (!result.ok) {
            setOutput([data.error ?? 'Something went wrong. Try again later.']);
            setOutputColor('red');
            return;
        }

        onDeleted(); // Redirects to '/exercises'
    }

    const buttonClass = (
        loading: boolean,
    ) => `flex flex-row items-center justify-center sm:text-lg font-medium p-2 rounded-md border-2 border-black text-black
        ${loading ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:bg-[oklch(63.5%_0.213_47.604)] hover:cursor-pointer'}`;

    return (
        <div className="mb-2 flex w-full flex-col">
            {editing && (
                <form
                    className="flex w-full flex-col"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (formLoading) return;
                        handleUpdateSubmit();
                    }}
                >
                    <ExerciseForm
                        values={values}
                        setValues={setValues}
                        errors={fieldErrors}
                        setErrors={setFieldErrors}
                        onChange={clearOutput}
                    />

                    {exercise.isRejected ? (
                        <div className="mx-4 mt-3 text-left text-xs text-stone-600">
                            This exercise was rejected, so it can&apos;t be suggested globally again.
                        </div>
                    ) : (
                        <>
                            <label className="mx-4 mt-3 flex flex-row items-center gap-2 text-left font-medium hover:cursor-pointer sm:text-lg">
                                <input
                                    type="checkbox"
                                    className="scale-125 accent-orange-500 hover:cursor-pointer"
                                    checked={suggest}
                                    onChange={(e) => {
                                        setSuggest(e.target.checked);
                                        clearOutput();
                                    }}
                                />
                                Suggest globally
                            </label>
                            <div className="mx-4 ml-10 text-left text-xs text-stone-600">
                                An admin will review it before it&apos;s added for everyone. You can use it right away
                                either way.
                            </div>
                        </>
                    )}

                    <div className="mx-4 mt-3 flex flex-row gap-2">
                        <button type="submit" className={`grow ${buttonClass(formLoading)}`}>
                            <Save className="mr-2" />
                            Save changes
                        </button>
                        <button type="button" className={`grow ${buttonClass(false)}`} onClick={cancelEditing}>
                            <X className="mr-2" />
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {!editing && (
                <div className="mx-4 flex flex-row gap-2">
                    <button
                        type="button"
                        className={`grow ${buttonClass(false)}`}
                        onClick={() => {
                            if (!formLoading) startEditing();
                        }}
                    >
                        <Pencil className="mr-2" />
                        Edit exercise
                    </button>
                    <button
                        type="button"
                        className={`grow ${buttonClass(formLoading)}`}
                        onClick={() => {
                            if (!formLoading) handleDelete();
                        }}
                    >
                        <Trash2 className="mr-2" />
                        Delete exercise
                    </button>
                </div>
            )}

            {output.length > 0 && (
                <div role="alert" className="w-full">
                    <ul
                        className={`mt-1 flex w-full list-disc flex-col items-start text-sm ${outputColor === 'red' ? 'text-red-700' : outputColor === 'green' ? 'text-green-800' : 'text-black'}`}
                    >
                        {output.map((line, i) => {
                            return (
                                <li key={i} className="mx-7 text-left">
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

export default EditExercisePanel;
