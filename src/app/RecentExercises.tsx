'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import InlineScript from '@/app/components/InlineScript';
import type { MyLift } from '@/lib/models';
import { useMyLiftsContext } from '@/app/components/contextProviders/MyLiftsProvider';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { formatDay, formatSet } from '@/app/exercises/[exercise]/liftDisplay';

// Its size when it was last displayed, as [page width, height]. Used to leave space for it while it loads, so the links below
// don't move just as the user taps one. Removed when there's nothing to display.
const SIZE_KEY = 'recent-exercises-size';
const SPACE_ID = 'recent-exercises-space';

// Also runs as an inline script, so it can't use anything from outside of it
const RESERVE_SPACE = `try {
    const [width, height] = JSON.parse(localStorage.getItem('${SIZE_KEY}'));
    if (width === document.documentElement.clientWidth) document.getElementById('${SPACE_ID}').style.minHeight = height + 'px';
} catch {}`;

// Links to the exercises the user logged most recently, on the home page. Nothing is displayed until they load, or if
// there are none (including while signed out, or if they fail to load), as the rest of the page works without them.
const RecentExercises = () => {
    const { status } = useSession();
    const { useKgs } = useUnitContext();

    // Refreshes each visit, displaying previous data (if any) meanwhile
    const { recentLifts, recentLiftsError, refreshRecentLifts } = useMyLiftsContext();
    useEffect(() => {
        if (status !== 'authenticated') return;
        refreshRecentLifts();
    }, [status, refreshRecentLifts]);

    const spaceRef = useRef<HTMLDivElement>(null);
    const isEmpty = status === 'unauthenticated' || recentLifts?.length === 0;
    const isLoading = !isEmpty && recentLifts === null && recentLiftsError === '';
    useLayoutEffect(() => {
        const space = spaceRef.current;
        if (space === null) return;
        try {
            if (isLoading) {
                // Already done by the inline script, unless the user followed a link here
                const size = JSON.parse(localStorage.getItem(SIZE_KEY) ?? 'null');
                if (size?.[0] === document.documentElement.clientWidth) space.style.minHeight = `${size[1]}px`;
                return;
            }
            space.style.minHeight = '';
            if (isEmpty) localStorage.removeItem(SIZE_KEY);
            else if (recentLifts !== null) {
                const size = [document.documentElement.clientWidth, space.offsetHeight];
                localStorage.setItem(SIZE_KEY, JSON.stringify(size));
            }
        } catch {} // Storage is turned off
    }, [isLoading, isEmpty, recentLifts, useKgs]);

    return (
        <>
            {/* Its height is only changed above, not by React */}
            <div ref={spaceRef} id={SPACE_ID} suppressHydrationWarning className="flex w-full flex-col">
                {!isEmpty && recentLifts !== null && <RecentList lifts={recentLifts} useKgs={useKgs} />}
            </div>
            <InlineScript html={RESERVE_SPACE} />
        </>
    );
};

const RecentList = ({ lifts, useKgs }: { lifts: MyLift[]; useKgs: boolean }) => {
    return (
        <section aria-labelledby="recent-exercises" className="mb-4 flex w-full flex-col items-center">
            <h2 id="recent-exercises" className="mb-2 text-lg font-semibold sm:text-xl">
                Recent Exercises
            </h2>
            <ul className="flex w-full flex-col px-4 sm:w-[80%] sm:px-0">
                {lifts.map((lift) => (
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
