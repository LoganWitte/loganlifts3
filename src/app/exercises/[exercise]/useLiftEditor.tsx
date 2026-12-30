'use client';

import { useState } from 'react';
import { fetchJson } from '@/lib/fetchJson';
import { checkLiftFields, checkCalculatedWeight, type LiftFieldErrors } from '@/lib/liftChecks';
import type { Category, Lift } from '@/lib/models';
import LiftFieldInputs, {
    EMPTY_LIFT_FIELD_ERRORS,
    fromLift,
    getFormEffectiveWeight,
    toLiftFields,
    type EditableLift,
    type LiftFormValues,
} from './LiftFieldInputs';

interface LiftEditorOptions<T extends EditableLift> {
    lift: T;
    weightCoefficient: number | null;
    category: Category;
    useKgs: boolean;
    accountBodyWeight: number | null;
    onUpdated: (lift: Lift, bodyWeightUpdated: boolean) => void;
    onDeleted: (lift: T) => void;
}

// Editing & deleting one of the user's lifts, on '/exercises/[exercise]' & '/lifts'.
// Display 'fields' while 'editing', & 'output' (errors & messages) at any time.
function useLiftEditor<T extends EditableLift>({
    lift,
    weightCoefficient,
    category,
    useKgs,
    accountBodyWeight,
    onUpdated,
    onDeleted,
}: LiftEditorOptions<T>) {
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

    const fields = (
        <LiftFieldInputs
            values={values}
            setValues={setValues}
            errors={fieldErrors}
            setErrors={setFieldErrors}
            weightCoefficient={weightCoefficient}
            category={category}
            useKgs={useKgs}
            accountBodyWeight={accountBodyWeight}
            resetKey={resetKey}
            isSignedIn
            idPrefix={`edit-${lift.id}`}
            onChange={clearOutput}
        />
    );

    const outputList = output.length > 0 && (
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
    );

    return { editing, formLoading, startEditing, cancelEditing, handleSave, handleDelete, fields, output: outputList };
}

export default useLiftEditor;
