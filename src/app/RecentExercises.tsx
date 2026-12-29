'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useMyLiftsContext } from '@/app/components/contextProviders/MyLiftsProvider';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { formatDay, formatSet } from '@/app/exercises/[exercise]/liftDisplay';

// Links to the exercises the user logged most recently, on the home page. Nothing is displayed until they load, or if
// there are none (including while signed out, or if they fail to load), as the rest of the page works without them.
const RecentExercises = () => {
    const { status } = useSession();
    const { useKgs } = useUnitContext();

    // Refreshes each visit, displaying previous data (if any) meanwhile
    const { recentLifts, refreshRecentLifts } = useMyLiftsContext();
    useEffect(() => {
        if (status !== 'authenticated') return;
        refreshRecentLifts();
    }, [status, refreshRecentLifts]);

    if (recentLifts === null || recentLifts.length === 0) return null;

    return (
        <section aria-labelledby="recent-exercises" className="mb-4 flex w-full flex-col items-center">
            <h2 id="recent-exercises" className="mb-2 text-lg font-semibold sm:text-xl">
                Recent Exercises
            </h2>
            <ul className="flex w-full flex-col px-4 sm:w-[80%] sm:px-0">
                {recentLifts.map((lift) => (
                    <li key={lift.exercise.id} className="mb-2 last:mb-0">
                        <Link
                            href={`/exercises/${lift.exercise.URLSlug}`}
                            className="flex w-full flex-col rounded-md border border-black bg-white p-2 text-left hover:bg-orange-100 sm:border-2"
                        >
                            <span className="font-semibold wrap-anywhere sm:text-lg">{lift.exercise.name}</span>
                            <span className="text-sm">
                                Last set: {formatSet(lift, useKgs)}, {formatDay(new Date(lift.time))}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default RecentExercises;
