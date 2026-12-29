'use client';

import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { fetchJson } from '@/lib/fetchJson';
import type { Lift } from '@/lib/models';
import { fromLift, toLiftFields, type EditableLift } from './LiftFieldInputs';
import { formatLiftTime, formatWeight } from './liftDisplay';

interface DeletedLiftBarProps {
    lift: EditableLift; // The last lift deleted
    exerciseId: string;
    exerciseName?: string; // Only needed if it isn't clear from the page
    weightCoefficient: number | null;
    useKgs: boolean;
    onRestored: (lift: Lift) => void;
}

// Says that a lift was deleted, with a button to put it back
const DeletedLiftBar = (props: DeletedLiftBarProps) => {
    const { lift, exerciseId, exerciseName, weightCoefficient, useKgs, onRestored } = props;
    const [restoring, setRestoring] = useState(false);
    const [error, setError] = useState('');

    async function handleRestore() {
        if (restoring) return;
        setRestoring(true);
        setError('');

        // Logs the lift again with the same id, using '/api/lifts/create' endpoint
        const { ok, data } = await fetchJson('/api/lifts/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: lift.id,
                isRestore: true,
                exerciseId,
                ...toLiftFields(fromLift(lift, weightCoefficient), weightCoefficient),
            }),
        });
        setRestoring(false);

        if (!ok) {
            setError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        onRestored(data.lift);
    }

    return (
        <div
            role="status"
            className="mb-2 flex w-full flex-row flex-wrap items-center justify-between gap-2 rounded-md border-2 border-black bg-orange-100 px-3 py-1 text-left text-sm"
        >
            <span>
                Deleted {exerciseName !== undefined && `${exerciseName}, `}
                {formatWeight(lift.weight, useKgs)} × {lift.reps}, {formatLiftTime(lift.time)}.
                {error !== '' && <span className="block text-red-700">{error}</span>}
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
    );
};

export default DeletedLiftBar;
