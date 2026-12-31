'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ArrowDown } from 'lucide-react';
import type { PublicLift, PublicProfileLifts } from '@/lib/models';
import { getProfilePhotoLoader } from '@/lib/profilePhotoLoader';
import LoadError from '@/app/components/LoadError';
import UnitToggle from '@/app/components/UnitToggle';
import LiftLabels, { LIFT_LABELS_HINT } from '@/app/components/LiftLabels';
import LiftNote from '@/app/components/LiftNote';
import LiftStat from '@/app/components/LiftStat';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { formatLiftTime, formatWeight } from '@/app/exercises/[exercise]/liftDisplay';
import { formatMemberSince } from '../ProfileCard';
import { useProfileContext } from '@/app/components/contextProviders/ProfileProvider';
import ReportButton from './ReportButton';

const PANEL_CLASS =
    'flex flex-col items-center justify-center text-center p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black w-full sm:min-w-144 md:min-w-160 sm:w-[60vw]';

// Displays "—" for values hidden by the user's privacy settings (or not recorded)
function formatOptionalWeight(pounds: number | null, useKgs: boolean): string {
    return pounds !== null ? formatWeight(pounds, useKgs) : '—';
}

// Short summary of a lift, e.g. "135.00lb × 5 (est. 1RM 157.50lb)".
// Bodyweight exercises with hidden weights (private body weight) show added weight & reps only.
function formatLiftSummary(lift: PublicLift, useKgs: boolean): string {
    const traditional = lift.exercise.weightCoefficient === null;
    if (lift.weight !== null && lift.oneRepMax !== null) {
        return `${traditional ? '' : 'Equivalent to '}${formatWeight(lift.weight, useKgs)} × ${lift.reps} (est. 1RM ${formatWeight(lift.oneRepMax, useKgs)})`;
    }
    return lift.addedWeight !== null
        ? `+${formatWeight(lift.addedWeight, useKgs)} × ${lift.reps}`
        : `${lift.reps} ${lift.reps === 1 ? 'rep' : 'reps'}`;
}

// e.g. "On a machine, 2:1". null if neither is known.
function formatMachine({ onMachine, cableRatio }: PublicLift): string | null {
    const parts = [onMachine ? 'On a machine' : null, cableRatio !== null ? `${cableRatio}:1` : null];
    return parts.filter((part) => part !== null).join(', ') || null;
}

// Values displayed for each recent lift, matching 'LiftStats' in 'LiftHistory'
const PublicLiftStats = ({ lift, useKgs }: { lift: PublicLift; useKgs: boolean }) => {
    const traditional = lift.exercise.weightCoefficient === null;
    const machine = formatMachine(lift);
    return (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-left sm:grid-cols-3">
            <LiftStat label="Time" value={formatLiftTime(lift.time)} />
            <LiftStat label="Body weight" value={formatOptionalWeight(lift.bodyWeight, useKgs)} />
            {!traditional && <LiftStat label="Added weight" value={formatOptionalWeight(lift.addedWeight, useKgs)} />}
            <LiftStat
                label={traditional ? 'Weight' : 'Equivalent weight'}
                value={formatOptionalWeight(lift.weight, useKgs)}
            />
            <LiftStat label="Reps" value={String(lift.reps)} />
            <LiftStat label="Estimated 1RM" value={formatOptionalWeight(lift.oneRepMax, useKgs)} />
            {machine !== null && <LiftStat label="Machine" value={machine} />}
        </div>
    );
};

// Collapsible section with a scrolling list, matching 'Previous Lifts' in 'LiftHistory'
const CollapsibleList = ({ title, children }: { title: string; children: ReactNode }) => {
    const [expanded, setExpanded] = useState(true);

    return (
        <div className="mb-2 flex w-full flex-col items-center">
            <h2>
                <button
                    type="button"
                    className="mt-1 mb-2 flex items-center rounded-md p-1 text-xl hover:cursor-pointer hover:bg-stone-400 sm:text-2xl"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                >
                    {title}
                    <ArrowDown
                        className={`ml-1 transition-[rotate] duration-300 ease-in-out ${expanded && '-rotate-180'}`}
                    />
                </button>
            </h2>

            {/* Scrolls open / closed like 'Previous Lifts'. 'inert' stops its hidden links being reached by keyboard. */}
            <div
                inert={!expanded}
                className={`w-full overflow-hidden px-4 transition-all duration-300 ease-in-out ${expanded ? 'max-h-128' : 'max-h-0'}`}
            >
                <div
                    className={`flex max-h-128 w-full flex-col gap-2 overflow-y-auto ${expanded ? 'rounded-lg border border-gray-500 p-2' : ''}`}
                >
                    {children}
                </div>
            </div>
        </div>
    );
};

// Public lifts: collapsible lists of the best & heaviest lifts per exercise ('PRs'), then recent lifts
const ProfileLifts = ({
    lifts,
    total,
    useKgs,
    reportableUserId,
}: {
    lifts: PublicProfileLifts;
    total: number;
    useKgs: boolean;
    reportableUserId: string | null; // null on the user's own profile, as they can't report themselves
}) => {
    const { prs, heaviest, recent } = lifts;
    const heaviestBySlug = new Map(heaviest.map((lift) => [lift.exercise.URLSlug, lift]));

    if (recent.length === 0) {
        return <div className="mx-4 mb-2 sm:text-lg">No lifts logged yet.</div>;
    }

    return (
        <>
            <CollapsibleList title={`PRs (${prs.length})`}>
                <p className="text-sm text-stone-600">{LIFT_LABELS_HINT}</p>
                {prs.map((pr) => {
                    const heaviest = heaviestBySlug.get(pr.exercise.URLSlug) ?? pr;
                    const best = pr.id === heaviest.id ? [pr] : [pr, heaviest];
                    return (
                        <Link
                            key={pr.exercise.URLSlug}
                            href={`/exercises/${pr.exercise.URLSlug}`}
                            className="flex flex-col gap-1 rounded-md border-2 border-black bg-white p-3 text-left hover:cursor-pointer hover:bg-orange-100 sm:flex-row sm:items-center sm:justify-between"
                        >
                            <span className="text-lg font-bold">{pr.exercise.name}</span>
                            <span className="flex flex-col gap-1">
                                {best.map((lift, i) => (
                                    <span key={lift.id} className="flex flex-col sm:items-end">
                                        <span className="flex flex-row flex-wrap items-center gap-1 font-semibold">
                                            <span className="mr-1">{formatLiftSummary(lift, useKgs)}</span>
                                            <LiftLabels isPr={i === 0} isHeaviest={i === best.length - 1} />
                                        </span>
                                        <span className="text-xs text-stone-600">
                                            {[formatMachine(lift), formatLiftTime(lift.time)]
                                                .filter((part) => part !== null)
                                                .join(', ')}
                                        </span>
                                    </span>
                                ))}
                            </span>
                        </Link>
                    );
                })}
            </CollapsibleList>

            <CollapsibleList title={`Recent Lifts (${recent.length}${total > recent.length ? ` of ${total}` : ''})`}>
                {/* Already sorted newest first by '/api/users/[id]' */}
                {recent.map((lift) => (
                    <div key={lift.id} className="flex flex-col rounded-md border-2 border-black bg-white p-3">
                        <Link
                            href={`/exercises/${lift.exercise.URLSlug}`}
                            className="mb-1 w-fit text-left font-bold text-blue-700 underline hover:underline sm:no-underline"
                        >
                            {lift.exercise.name}
                        </Link>
                        <PublicLiftStats lift={lift} useKgs={useKgs} />
                        {lift.note !== null && (
                            <>
                                <LiftNote note={lift.note} />
                                {reportableUserId !== null && (
                                    <div className="mt-1">
                                        <ReportButton type="Note" userId={reportableUserId} liftId={lift.id} />
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                ))}
            </CollapsibleList>
        </>
    );
};

// The page for a single public profile ('/profiles/[id]')
const ProfileContent = () => {
    const { id } = useParams<{ id: string }>();
    const { status } = useSession();

    // Profile from '/api/users/[id]', stored in 'ProfileProvider' so revisiting this page shows it immediately while it refreshes.
    // 'profile' is null while loading for the first time. 'notFound' for private & nonexistent profiles alike.
    const { getProfileEntry, refreshProfile, browseHref } = useProfileContext();
    const { profile, notFound, error } = getProfileEntry(id);

    // Unit toggle, shared across pages & initialized from the user's preference ('UnitProvider')
    const { useKgs, setUseKgs } = useUnitContext();

    function handleUnitToggle(newUseKgs: boolean) {
        setUseKgs(newUseKgs);
    }

    // Refreshes the profile each visit once session has loaded, as owners may view their own private profile
    // Re-fetches if the user signs in / out ('refreshProfile' changes with the signed-in user)
    useEffect(() => {
        if (status === 'loading') return;
        refreshProfile(id);
    }, [status, id, refreshProfile]);

    if (notFound) {
        return (
            <div className={PANEL_CLASS}>
                <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">
                    User does not exist
                </h1>
                <Link href={browseHref} className="text-blue-700 underline hover:underline sm:no-underline">
                    Back to profiles
                </Link>
            </div>
        );
    }

    if (profile === null) {
        return (
            <div className={PANEL_CLASS}>
                {error === '' ? (
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                ) : (
                    <LoadError error={error} onRetry={() => refreshProfile(id)} />
                )}
                <Link href={browseHref} className="text-blue-700 underline hover:underline sm:no-underline">
                    Back to profiles
                </Link>
            </div>
        );
    }

    return (
        <div className={PANEL_CLASS}>
            {/* Shown only to the profile's owner */}
            {profile.isOwnProfile && (
                <div className="mb-2 w-full px-4">
                    <div className="flex flex-col items-center rounded-md border-2 border-black bg-gray-300 p-2">
                        <span className="font-semibold">
                            {profile.profilePublic
                                ? 'This is your public profile, as others see it.'
                                : 'Only you can see this. Your profile is private.'}
                        </span>
                        {!profile.profilePublic && (
                            <span className="text-sm">This is how it will look to others once it is public.</span>
                        )}
                        <Link
                            href="/account"
                            className="text-sm text-blue-700 underline hover:underline sm:no-underline"
                        >
                            Change privacy settings
                        </Link>
                        <Link href="/lifts" className="text-sm text-blue-700 underline hover:underline sm:no-underline">
                            See all of your lifts
                        </Link>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="mx-4 mb-2 flex flex-col items-center gap-1">
                <Image
                    className="border border-black"
                    loader={getProfilePhotoLoader(profile.image)}
                    src={profile.image ?? '/default_avatar.webp'}
                    alt={profile.image !== null ? `${profile.name}'s profile image` : 'Blank profile image'}
                    width={150}
                    height={150}
                />
                {profile.image !== null && !profile.isOwnProfile && <ReportButton type="Photo" userId={profile.id} />}
                <h1 className="text-xl font-semibold break-all sm:text-2xl">
                    {profile.name ?? <span className="text-stone-600">No username set</span>}
                </h1>
                <div className="text-sm text-stone-600">{formatMemberSince(profile.createdAt)}</div>
                {profile.bodyWeight !== null && (
                    <div className="sm:text-lg">
                        Body weight: <span className="font-bold">{formatWeight(profile.bodyWeight, useKgs)}</span>
                    </div>
                )}
            </div>

            {/* Displayed as plain text only. Line breaks are kept, and links aren't clickable. */}
            {profile.bio !== null && (
                <div className="mb-2 w-full px-4">
                    <p className="rounded-md border-2 border-black bg-white p-3 text-left wrap-break-word whitespace-pre-wrap">
                        {profile.bio}
                    </p>
                    {!profile.isOwnProfile && (
                        <div className="mt-1">
                            <ReportButton type="Bio" userId={profile.id} />
                        </div>
                    )}
                </div>
            )}

            <div className="my-2 w-full border-t border-black" />

            {profile.lifts === null ? (
                <div className="mx-4 mb-2 sm:text-lg">This user&apos;s lifts are private.</div>
            ) : (
                <>
                    {/* Shown only to the profile's owner, as 'lifts' is null for others */}
                    {!profile.liftsPublic && (
                        <div className="mb-2 w-full px-4">
                            <div className="rounded-md border-2 border-black bg-gray-300 p-2">
                                Only you can see these lifts. Others see that your lifts are private.
                            </div>
                        </div>
                    )}
                    <UnitToggle
                        falseString="Pounds"
                        trueString="Kilograms"
                        value={useKgs}
                        setValue={handleUnitToggle}
                    />
                    <ProfileLifts
                        lifts={profile.lifts}
                        total={profile.liftCount ?? 0}
                        useKgs={useKgs}
                        reportableUserId={profile.isOwnProfile ? null : profile.id}
                    />
                </>
            )}

            {/* Unit toggle for body weight, when there are no lifts to show it above */}
            {profile.lifts === null && profile.bodyWeight !== null && (
                <UnitToggle falseString="Pounds" trueString="Kilograms" value={useKgs} setValue={handleUnitToggle} />
            )}

            {!profile.isOwnProfile && (
                <div className="mt-2 flex w-full flex-col items-center px-4">
                    <ReportButton type="Profile" userId={profile.id} />
                </div>
            )}

            <Link href={browseHref} className="mt-2 text-blue-700 underline hover:underline sm:no-underline">
                Back to profiles
            </Link>
        </div>
    );
};

export default ProfileContent;
