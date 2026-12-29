import type { Metadata } from 'next';
import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import ExerciseContent from './ExerciseContent';

// Uses the exercise's name & description, e.g. for link previews. Only approved global exercises are named, as custom exercises are private.
export async function generateMetadata({ params }: PageProps<'/exercises/[exercise]'>): Promise<Metadata> {
    const { exercise: slug } = await params;
    try {
        const exercise = await prisma.exercise.findFirst({
            where: { URLSlug: slug, userId: null, isApproved: true },
            select: { name: true, description: true },
        });
        if (exercise === null) return { title: 'Exercise' };
        return {
            title: exercise.name,
            description: exercise.description ?? `Log your ${exercise.name} lifts and estimate your one-rep max.`,
        };
    } catch {
        // The page itself displays an error if the server has a problem
        return { title: 'Exercise' };
    }
}

// 'ExerciseContent' uses 'useSearchParams', so it must be wrapped in Suspense
export default function ExercisePage() {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                </div>
            }
        >
            <ExerciseContent />
        </Suspense>
    );
}
