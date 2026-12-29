'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import type { Exercise } from '@/lib/models';
import StatusLabel from '@/app/components/StatusLabel';
import Tag from '@/app/components/Tag';
import FavoriteButton from './FavoriteButton';

// Optional calculator values, passed through to the exercise page (e.g. from '/calculator')
export type CalculatorParams = {
    weight: number | undefined;
    reps: number | undefined;
};

interface ExerciseCardProps {
    exercise: Exercise;
    calculatorParams: CalculatorParams;
}

// Displays a single exercise, linking to its page
const ExerciseCard = ({ exercise, calculatorParams }: ExerciseCardProps) => {
    const { status } = useSession();
    const [favoriteError, setFavoriteError] = useState('');

    // Constructs href link with optional weight & reps query params
    const { weight, reps } = calculatorParams;
    const params = new URLSearchParams();
    if (weight !== undefined) params.set('weight', String(weight));
    if (reps !== undefined) params.set('reps', String(reps));
    const query = params.toString();
    const href = `/exercises/${exercise.URLSlug}${query ? '?' + query : ''}`;

    // Exercises returned from '/api/exercises/get' with a userId are always the current user's own
    const isOwned = exercise.userId !== null;

    return (
        // The star is beside the link rather than inside of it, as buttons can't be inside links
        <div className="relative flex flex-col">
            <Link
                href={href}
                className="flex grow flex-col rounded-md border-2 border-black bg-white p-3 text-left hover:cursor-pointer hover:bg-orange-100"
            >
                <div
                    className={`flex flex-row flex-wrap items-center gap-1 ${status === 'authenticated' ? 'pr-8' : ''}`}
                >
                    <span className="mr-1 text-lg font-bold sm:text-xl">{exercise.name}</span>
                    {isOwned && <StatusLabel label="Custom" color="orange" />}
                    {isOwned && exercise.isSuggested && <StatusLabel label="Suggested" color="green" />}
                    {isOwned && exercise.isRejected && <StatusLabel label="Rejected" color="red" />}
                </div>

                {/* Displays category, body parts, and tags in that order below name */}
                <div className="mt-2 text-sm text-black">
                    <Tag tag={exercise.category} />
                    {exercise.bodyParts.map((part) => (
                        <Tag key={part} tag={part} />
                    ))}
                    {exercise.tags.map((tag) => (
                        <Tag key={tag} tag={tag} />
                    ))}
                </div>
            </Link>
            {status === 'authenticated' && (
                <div className="absolute top-1 right-1">
                    <FavoriteButton exercise={exercise} setError={setFavoriteError} />
                </div>
            )}
            {favoriteError !== '' && (
                <p role="alert" className="text-left text-sm text-red-700">
                    {favoriteError}
                </p>
            )}
        </div>
    );
};

export default ExerciseCard;
