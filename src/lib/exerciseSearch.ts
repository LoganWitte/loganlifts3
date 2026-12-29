// Search & filters for lists of exercises ('/exercises' & '/admin/exercises')

import { BODY_PART_OPTIONS, CATEGORY_OPTIONS, type Exercise } from '@/lib/models';

type ExerciseSearch = {
    query: string;
    category: string; // One of CATEGORY_OPTIONS
    bodyPart: string; // One of BODY_PART_OPTIONS
};

// Splits text into lowercase words without accents or punctuation, e.g. "Pull-Up (Wide)" -> ['pull', 'up', 'wide']
function getWords(text: string): string[] {
    return (
        text
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .toLowerCase()
            .match(/[\p{L}\p{N}]+/gu) ?? []
    );
}

// Text to search within. Includes each field without spaces, so "pullup" finds "Pull-Up" & "Pull Up".
function getSearchText(fields: string[]): string {
    return fields
        .map(getWords)
        .map((words) => `${words.join(' ')} ${words.join('')}`)
        .join('\n');
}

// Returns the exercises matching a search. Every word must be found, in any order, in the exercise's name, description,
// category, body parts, tags, or 'getExtraFields'. The closest matches are first, otherwise keeping the original order.
export function searchExercises<T extends Exercise>(
    exercises: T[],
    { query, category, bodyPart }: ExerciseSearch,
    getExtraFields: (exercise: T) => string[] = () => [],
): T[] {
    const words = getWords(query);
    if (words.length === 0 && query.trim().length > 0) return []; // Only punctuation

    const anyBodyPart = bodyPart === BODY_PART_OPTIONS[0];
    const matches: { exercise: T; rank: number }[] = [];

    for (const exercise of exercises) {
        if (category !== CATEGORY_OPTIONS[0] && exercise.category !== category) continue;

        // "Whole Body" exercises engage every body part, so they're included after those which list it
        const listsBodyPart = anyBodyPart || exercise.bodyParts.some((part) => part === bodyPart);
        if (!listsBodyPart && !exercise.bodyParts.includes('Whole Body')) continue;

        const name = getSearchText([exercise.name]);
        const nameMatches = words.every((word) => name.includes(word));
        if (!nameMatches) {
            const text = getSearchText([
                exercise.name,
                exercise.description ?? '',
                exercise.category,
                ...exercise.bodyParts,
                ...exercise.tags,
                ...getExtraFields(exercise),
            ]);
            if (!words.every((word) => text.includes(word))) continue;
        }

        matches.push({ exercise, rank: (listsBodyPart ? 0 : 2) + (nameMatches ? 0 : 1) });
    }

    return matches.sort((a, b) => a.rank - b.rank).map(({ exercise }) => exercise);
}
