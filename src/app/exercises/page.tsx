import type { Metadata } from "next";
import { Suspense } from "react";
import ExerciseBrowser from "./ExerciseBrowser";

export const metadata: Metadata = { title: "Exercises" };

// 'ExerciseBrowser' uses 'useSearchParams', so it must be wrapped in Suspense
export default function ExercisesPage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center text-center p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160 sm:w-[60vw]">
                <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                    Loading...
                </div>
            </div>
        }>
            <ExerciseBrowser />
        </Suspense>
    );
}