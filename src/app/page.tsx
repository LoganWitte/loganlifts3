import Link from 'next/link';
import { Calculator, Dumbbell, History, Smartphone, Users, Weight } from 'lucide-react';
import RecentExercises from './RecentExercises';

const Page = () => {
    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">
                Welcome to LoganLifts
            </h1>

            <div className="mx-4 mb-2 sm:text-lg">
                All-in-one lifting platform. Track lifts, view PR&apos;s, and estimate your one-rep max all in one spot!
            </div>

            <RecentExercises />

            <h2 className="mb-2 flex flex-row justify-center text-lg font-semibold sm:text-xl">Available Tools</h2>

            <Link
                href="/calculator"
                className="mx-4 mb-2 flex w-fit flex-row items-center rounded-md border border-black bg-orange-500 p-2 text-left font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:w-[80%] sm:border-2 sm:text-lg"
            >
                <Calculator className="mr-2" />
                <div className="flex flex-col items-start">
                    <span className="font-semibold">Lift Calculator</span>
                    <span className="text-sm font-normal">
                        Estimate your one-rep max and see equivalent weights across rep ranges.
                    </span>
                </div>
            </Link>

            <Link
                href="/plates"
                className="mx-4 mb-2 flex w-fit flex-row items-center rounded-md border border-black bg-orange-500 p-2 text-left font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:w-[80%] sm:border-2 sm:text-lg"
            >
                <Weight className="mr-2" />
                <div className="flex flex-col items-start">
                    <span className="font-semibold">Plate Calculator</span>
                    <span className="text-sm font-normal">See which plates to load on each side of the bar.</span>
                </div>
            </Link>

            <Link
                href="/exercises"
                className="mx-4 mb-2 flex w-fit flex-row items-center rounded-md border border-black bg-orange-500 p-2 text-left font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:w-[80%] sm:border-2 sm:text-lg"
            >
                <Dumbbell className="mr-2" />
                <div className="flex flex-col items-start">
                    <span className="font-semibold">Exercises</span>
                    <span className="text-sm font-normal">
                        Browse exercises, log your lifts, and track your previous bests.
                    </span>
                </div>
            </Link>

            <Link
                href="/profiles"
                className="mx-4 mb-2 flex w-fit flex-row items-center rounded-md border border-black bg-orange-500 p-2 text-left font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:w-[80%] sm:border-2 sm:text-lg"
            >
                <Users className="mr-2" />
                <div className="flex flex-col items-start">
                    <span className="font-semibold">Profiles</span>
                    <span className="text-sm font-normal">
                        Browse public profiles and see other lifters&apos; PR&apos;s.
                    </span>
                </div>
            </Link>

            <Link
                href="/lifts"
                className="mx-4 mb-2 flex w-fit flex-row items-center rounded-md border border-black bg-orange-500 p-2 text-left font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:w-[80%] sm:border-2 sm:text-lg"
            >
                <History className="mr-2" />
                <div className="flex flex-col items-start">
                    <span className="font-semibold">My Lifts</span>
                    <span className="text-sm font-normal">
                        See every lift you&apos;ve logged, your PR&apos;s, and your weekly sets.
                    </span>
                </div>
            </Link>

            {/* Hidden in the installed app, where it isn't needed */}
            <div className="installed:hidden flex w-full flex-col items-center">
                <h2 className="mt-2 mb-2 flex flex-row justify-center text-lg font-semibold sm:text-xl">Get the App</h2>

                <Link
                    href="/install"
                    className="mx-4 mb-2 flex w-fit flex-row items-center rounded-md border border-black bg-orange-500 p-2 text-left font-medium text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] sm:w-[80%] sm:border-2 sm:text-lg"
                >
                    <Smartphone className="mr-2" />
                    <div className="flex flex-col items-start">
                        <span className="font-semibold">Add to Home Screen</span>
                        <span className="text-sm font-normal">
                            Open LoganLifts like an app on your phone or computer.
                        </span>
                    </div>
                </Link>
            </div>
        </div>
    );
};

export default Page;
