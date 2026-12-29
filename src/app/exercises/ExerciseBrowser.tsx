'use client';

import { useSession } from 'next-auth/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { BODY_PART_OPTIONS, CATEGORY_OPTIONS, type Exercise } from '@/lib/models';
import { searchExercises } from '@/lib/exerciseSearch';
import { replaceUrl } from '@/lib/replaceUrl';
import ExerciseCard, { type CalculatorParams } from './ExerciseCard';
import { useExerciseContext } from '@/app/components/contextProviders/ExerciseProvider';
import LoadError from '@/app/components/LoadError';
import Pagination, { getPageCount, MAX_PER_PAGE } from '@/app/components/Pagination';

// Number of exercises shown per page by default
const DEFAULT_PER_PAGE = 12;

// Search param keys used to save filters in the URL
const SEARCH_PARAM = 'search';
const CATEGORY_PARAM = 'category';
const BODY_PART_PARAM = 'bodyPart';
const MINE_PARAM = 'mine';
const FAVORITES_PARAM = 'favorites';
const PAGE_PARAM = 'page';
const PER_PAGE_PARAM = 'perPage';

// Parses a positive whole number search param, or returns the fallback if missing / invalid
function parsePositiveIntParam(value: string | null, fallback: number, max: number): number {
    const parsed = value === null ? NaN : parseInt(value);
    return isNaN(parsed) || parsed < 1 ? fallback : Math.min(parsed, max);
}

const Page = () => {
    const { status } = useSession();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Pulls & sanitizes filters from searchParams, falling back to defaults if invalid
    const paramSearch = searchParams.get(SEARCH_PARAM);
    const paramCategory = searchParams.get(CATEGORY_PARAM);
    const paramBodyPart = searchParams.get(BODY_PART_PARAM);

    // Form inputs (filters)
    const [searchQuery, setSearchQuery] = useState(paramSearch ?? '');
    const [category, setCategory] = useState(
        paramCategory !== null && CATEGORY_OPTIONS.includes(paramCategory) ? paramCategory : CATEGORY_OPTIONS[0],
    );
    const [bodyPart, setBodyPart] = useState(
        paramBodyPart !== null && BODY_PART_OPTIONS.includes(paramBodyPart) ? paramBodyPart : BODY_PART_OPTIONS[0],
    );
    const [mineOnly, setMineOnly] = useState(searchParams.get(MINE_PARAM) === 'true');
    const [favoritesOnly, setFavoritesOnly] = useState(searchParams.get(FAVORITES_PARAM) === 'true');
    // Pagination (1-based page). Reset to the first page whenever a filter changes.
    const [page, setPage] = useState(parsePositiveIntParam(searchParams.get(PAGE_PARAM), 1, Number.MAX_SAFE_INTEGER));
    const [perPage, setPerPage] = useState(
        parsePositiveIntParam(searchParams.get(PER_PAGE_PARAM), DEFAULT_PER_PAGE, MAX_PER_PAGE),
    );

    // Pulls & sanitizes calculator values from searchParams (e.g. from '/calculator'), passed through to exercise pages
    const calculatorParams: CalculatorParams = useMemo(() => {
        const weightParam = searchParams.get('weight');
        const repsParam = searchParams.get('reps');

        let weight: number | undefined = weightParam === null ? undefined : parseFloat(weightParam);
        let reps: number | undefined = repsParam === null ? undefined : parseInt(repsParam);
        if (weight !== undefined) {
            weight = isNaN(weight) ? undefined : Math.max(Math.round(weight * 100) / 100, 0);
        }
        if (reps !== undefined) {
            reps = isNaN(reps) ? undefined : Math.max(reps, 0);
        }

        return { weight, reps };
    }, [searchParams]);

    // Pulls exercises from context. 'storedExercises' is null until the first fetch completes,
    // otherwise it holds the most recent data (possibly from a previous visit) while refreshing.
    const {
        exercises: storedExercises,
        userData,
        isLoading,
        error: fetchError,
        refreshExercises,
        setBrowseHref,
    } = useExerciseContext();
    const exercises = useMemo(() => storedExercises ?? [], [storedExercises]);

    // Saves filters to URL (without adding history entries), preserving any other params (e.g. calculator values)
    // Only non-default filter values are written, keeping the URL short
    useEffect(() => {
        const params = new URLSearchParams(searchParams.toString());

        const setOrDelete = (key: string, value: string | null) => {
            if (value === null) params.delete(key);
            else params.set(key, value);
        };
        setOrDelete(SEARCH_PARAM, searchQuery.trim().length > 0 ? searchQuery : null);
        setOrDelete(CATEGORY_PARAM, category !== CATEGORY_OPTIONS[0] ? category : null);
        setOrDelete(BODY_PART_PARAM, bodyPart !== BODY_PART_OPTIONS[0] ? bodyPart : null);
        setOrDelete(MINE_PARAM, mineOnly ? 'true' : null);
        setOrDelete(FAVORITES_PARAM, favoritesOnly ? 'true' : null);
        setOrDelete(PAGE_PARAM, page !== 1 ? String(page) : null);
        setOrDelete(PER_PAGE_PARAM, perPage !== DEFAULT_PER_PAGE ? String(perPage) : null);

        const query = params.toString();
        const href = query ? `${pathname}?${query}` : pathname;
        setBrowseHref(href); // Used by "Back to exercises"
        if (query === searchParams.toString()) return;
        replaceUrl(href);
    }, [
        searchQuery,
        category,
        bodyPart,
        mineOnly,
        favoritesOnly,
        page,
        perPage,
        searchParams,
        pathname,
        setBrowseHref,
    ]);

    // Refreshes exercises each visit once session has loaded ('/api/exercises/get')
    // Re-fetches if the user signs in / out, since the result includes the user's own exercises
    useEffect(() => {
        if (status === 'loading') return;
        refreshExercises();
    }, [status, refreshExercises]);

    // Favorites are listed first. This only updates each visit, so exercises don't move as soon as they're starred.
    const [listedFirst, setListedFirst] = useState<Set<string> | null>(null);
    if (listedFirst === null && storedExercises !== null) {
        setListedFirst(new Set(Object.keys(userData).filter((id) => userData[id].isFavorite)));
    }

    // Filters exercises by search query (name, description, tags, category, body parts), category, body part, ownership, and favorites
    const filteredExercises = useMemo(() => {
        const signedIn = status === 'authenticated';
        const available = exercises.filter(
            (ex) =>
                (!(mineOnly && signedIn) || ex.userId !== null) &&
                (!(favoritesOnly && signedIn) || userData[ex.id]?.isFavorite),
        );
        const isFirst = (ex: Exercise) => listedFirst?.has(ex.id) ?? false;
        return searchExercises([...available.filter(isFirst), ...available.filter((ex) => !isFirst(ex))], {
            query: searchQuery,
            category,
            bodyPart,
        });
    }, [exercises, userData, listedFirst, searchQuery, category, bodyPart, mineOnly, favoritesOnly, status]);

    // Clamps the page to the available pages (e.g. after results shrink), without changing the saved page
    const pageCount = getPageCount(filteredExercises.length, perPage);
    const currentPage = Math.min(page, pageCount);
    const pageExercises = filteredExercises.slice((currentPage - 1) * perPage, currentPage * perPage);

    // Changing the page size keeps the first visible exercise on screen
    function handlePerPageChange(newPerPage: number) {
        const firstIndex = (currentPage - 1) * perPage;
        setPerPage(newPerPage);
        setPage(Math.floor(firstIndex / newPerPage) + 1);
    }

    // The bottom controls also scroll back up to the top of the results
    const resultsRef = useRef<HTMLDivElement>(null);
    function handleBottomPageChange(newPage: number) {
        setPage(newPage);
        resultsRef.current?.scrollIntoView({ block: 'start' });
    }

    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">Exercises</h1>

            {/* Search + Filters */}
            <div className="flex w-full flex-col">
                <input
                    type="text"
                    aria-label="Search exercises"
                    className="mx-4 flex flex-row justify-center rounded-md border-2 border-black bg-white p-2 text-black"
                    placeholder="Search by name, body part, or tag"
                    value={searchQuery}
                    onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                    }}
                />

                <div className="mx-4 mt-2 flex flex-col gap-2 sm:flex-row">
                    <select
                        aria-label="Filter by category"
                        className="grow rounded-md border-2 border-black bg-white p-2 text-black hover:cursor-pointer"
                        value={category}
                        onChange={(e) => {
                            setCategory(e.target.value);
                            setPage(1);
                        }}
                    >
                        {CATEGORY_OPTIONS.map((option) => {
                            return (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            );
                        })}
                    </select>

                    <select
                        aria-label="Filter by body part"
                        className="grow rounded-md border-2 border-black bg-white p-2 text-black hover:cursor-pointer"
                        value={bodyPart}
                        onChange={(e) => {
                            setBodyPart(e.target.value);
                            setPage(1);
                        }}
                    >
                        {BODY_PART_OPTIONS.map((option) => {
                            return (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            );
                        })}
                    </select>
                </div>

                <div className="mx-4 mt-2 flex flex-row flex-wrap items-center justify-between gap-2">
                    {status === 'authenticated' ? (
                        <div className="flex flex-col gap-1">
                            <label className="flex flex-row items-center gap-2 text-left font-medium hover:cursor-pointer sm:text-lg">
                                <input
                                    type="checkbox"
                                    className="scale-125 accent-orange-500 hover:cursor-pointer"
                                    checked={favoritesOnly}
                                    onChange={(e) => {
                                        setFavoritesOnly(e.target.checked);
                                        setPage(1);
                                    }}
                                />
                                Show only favorites
                            </label>
                            <label className="flex flex-row items-center gap-2 text-left font-medium hover:cursor-pointer sm:text-lg">
                                <input
                                    type="checkbox"
                                    className="scale-125 accent-orange-500 hover:cursor-pointer"
                                    checked={mineOnly}
                                    onChange={(e) => {
                                        setMineOnly(e.target.checked);
                                        setPage(1);
                                    }}
                                />
                                Show only my exercises
                            </label>
                        </div>
                    ) : (
                        <div />
                    )}

                    <Pagination
                        page={currentPage}
                        setPage={setPage}
                        perPage={perPage}
                        setPerPage={handlePerPageChange}
                        total={filteredExercises.length}
                    />
                </div>
            </div>

            {/* Results */}
            <div
                ref={resultsRef}
                className="mt-3 grid w-full scroll-mt-4 grid-cols-1 gap-3 px-4 sm:grid-cols-2 lg:grid-cols-3"
            >
                {/* Previous data (if any) is displayed while refreshing */}
                {storedExercises === null && fetchError === '' ? (
                    <p className="col-span-full text-center text-lg font-semibold">Loading exercises...</p>
                ) : storedExercises === null ? (
                    <LoadError error={fetchError} onRetry={refreshExercises} />
                ) : filteredExercises.length === 0 && isLoading ? (
                    <p className="col-span-full text-center text-lg font-semibold">Loading exercises...</p>
                ) : filteredExercises.length === 0 ? (
                    <p className="col-span-full text-center text-lg font-semibold">
                        {favoritesOnly && status === 'authenticated'
                            ? 'No favorites match these filters. Use the star on an exercise to add it.'
                            : 'No exercises match these filters.'}
                    </p>
                ) : (
                    pageExercises.map((exercise) => (
                        <ExerciseCard key={exercise.id} exercise={exercise} calculatorParams={calculatorParams} />
                    ))
                )}
            </div>

            {/* Bottom page controls, so the next page can be reached without scrolling back up */}
            {pageCount > 1 && (
                <div className="mt-3 flex w-full flex-row justify-center px-4">
                    <Pagination
                        page={currentPage}
                        setPage={handleBottomPageChange}
                        perPage={perPage}
                        setPerPage={handlePerPageChange}
                        total={filteredExercises.length}
                    />
                </div>
            )}

            {/* Failed refresh while previous data is displayed */}
            {storedExercises !== null && fetchError !== '' && (
                <LoadError error={`Couldn't refresh exercises: ${fetchError}`} onRetry={refreshExercises} />
            )}

            {/* Create exercise link */}
            <Link
                href="/exercises/add"
                className="mx-4 mt-4 mb-1 flex w-fit max-w-full flex-row items-center justify-center rounded-md border-2 border-black bg-orange-500 p-2 font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:px-6 sm:text-lg"
            >
                <Plus className="mr-4 ml-2 sm:ml-0" />
                Create custom exercise
            </Link>
        </div>
    );
};

export default Page;
