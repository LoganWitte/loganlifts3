import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import ExerciseContent from "./ExerciseContent";

// Uses the exercise's name as the title. Only approved global exercises are named, as custom exercises are private.
export async function generateMetadata({ params }: PageProps<'/exercises/[exercise]'>): Promise<Metadata> {
    const { exercise: slug } = await params;
    try {
        const exercise = await prisma.exercise.findFirst({
            where: { URLSlug: slug, userId: null, isApproved: true },
            select: { name: true },
        });
        return { title: exercise?.name ?? "Exercise" };
    }
    catch {
        // The page itself displays an error if the server has a problem
        return { title: "Exercise" };
    }
}

// 'ExerciseContent' uses 'useSearchParams', so it must be wrapped in Suspense
export default function ExercisePage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center text-center p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160 sm:w-[60vw]">
                <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                    Loading...
                </div>
            </div>
        }>
            <ExerciseContent />
        </Suspense>
    );
}