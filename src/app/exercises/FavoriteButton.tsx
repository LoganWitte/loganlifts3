'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import type { Exercise } from '@/lib/models';
import { fetchJson } from '@/lib/fetchJson';
import { useExerciseContext } from '@/app/components/contextProviders/ExerciseProvider';

interface FavoriteButtonProps {
    exercise: Exercise;
    setError: (error: string) => void; // Displayed by the parent, or "" to clear it
}

// Star which adds an exercise to the signed-in user's favorites, or removes it
const FavoriteButton = ({ exercise, setError }: FavoriteButtonProps) => {
    const { userData, updateUserData } = useExerciseContext();
    const isFavorite = userData[exercise.id]?.isFavorite ?? false;
    const [saving, setSaving] = useState(false);

    // Changes immediately, & is reverted if saving fails
    async function handleClick() {
        if (saving) return;
        setSaving(true);
        setError('');
        updateUserData(exercise.id, { isFavorite: !isFavorite });

        const { ok, data } = await fetchJson('/api/exercises/userdata', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ exerciseId: exercise.id, isFavorite: !isFavorite }),
        });
        if (!ok) {
            updateUserData(exercise.id, { isFavorite });
            setError(data.error ?? 'Something went wrong. Try again later.');
        }
        setSaving(false);
    }

    return (
        <button
            type="button"
            aria-label={`Favorite ${exercise.name}`}
            aria-pressed={isFavorite}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className="rounded-full p-2 hover:cursor-pointer hover:bg-stone-300"
            onClick={handleClick}
        >
            <Star className={isFavorite ? 'fill-orange-500' : 'fill-white'} />
        </button>
    );
};

export default FavoriteButton;
