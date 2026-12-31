// Server-only helpers shared by the '/api/users/*' routes, which return other users' public profiles.
// Uses Prisma types, so this must never be imported into client components.
// Every privacy rule is applied here, so the routes can't drift apart. Never return a user object that
// hasn't been through these functions, and never widen the selects below to include private fields
// (email, password, token fields, isAdmin, emailVerified, bodyWeightAutoUpdate, bodyWeightUpdatedAt, lift userId).

import type { Prisma } from '@/generated/prisma/client';
import { isHeavierLift, usesCableRatio } from '@/lib/liftChecks';
import type { PublicLift, PublicProfile, PublicProfileLifts, PublicProfileSummary } from '@/lib/models';

// Most recent lifts included in a profile. All lifts are still used for PRs.
const RECENT_LIFTS_LIMIT = 50;

// Lifts shown on (and counted for) public profiles: only lifts on approved global exercises.
// This also keeps the names of users' custom exercises private.
export const PUBLIC_LIFT_WHERE = {
    exercise: { userId: null, isApproved: true },
} satisfies Prisma.LiftWhereInput;

// The only user fields ever read for a public profile
export const PUBLIC_USER_SELECT = {
    id: true,
    name: true,
    createdAt: true,
    image: true,
    bio: true,
    bodyWeight: true,
    profilePublic: true,
    forcedPrivate: true,
    forcedPrivateUntil: true,
    profilePhotoPublic: true,
    bioPublic: true,
    bodyWeightPublic: true,
    liftsPublic: true,
    _count: { select: { lifts: { where: PUBLIC_LIFT_WHERE } } },
} satisfies Prisma.UserSelect;

// The only lift fields ever read for a public profile
export const PUBLIC_LIFT_SELECT = {
    id: true,
    reps: true,
    time: true,
    weight: true,
    oneRepMax: true,
    bodyWeight: true,
    addedWeight: true,
    note: true, // Only returned if 'notePublic' is true (see 'toPublicLift')
    notePublic: true,
    machineId: true, // Only whether there is one is returned
    cableRatio: true,
    exercise: { select: { name: true, URLSlug: true, category: true, weightCoefficient: true } },
} satisfies Prisma.LiftSelect;

export type PublicUserRow = Prisma.UserGetPayload<{ select: typeof PUBLIC_USER_SELECT }>;
export type PublicLiftRow = Prisma.LiftGetPayload<{ select: typeof PUBLIC_LIFT_SELECT }>;

// Whether an admin has made a user's profile private. It ends by itself, so 'forcedPrivate' alone isn't enough.
export function isForcedPrivate(user: { forcedPrivate: boolean; forcedPrivateUntil: Date | null }): boolean {
    return user.forcedPrivate && (user.forcedPrivateUntil === null || user.forcedPrivateUntil > new Date());
}

// Users whose profile can be seen by others, matching 'canViewProfile'
export function getPublicUserWhere(): Prisma.UserWhereInput {
    return {
        profilePublic: true,
        name: { not: null },
        OR: [{ forcedPrivate: false }, { forcedPrivateUntil: { lte: new Date() } }],
    };
}

// Whether the viewer may see this profile at all. A private profile, or one without a username (which can't be
// made public), is only visible to its owner. Callers must return the same 404 as for a nonexistent user otherwise.
export function canViewProfile(
    user: {
        id: string;
        name: string | null;
        profilePublic: boolean;
        forcedPrivate: boolean;
        forcedPrivateUntil: Date | null;
    },
    viewerId: string | null,
): boolean {
    if (viewerId !== null && user.id === viewerId) return true;
    return user.profilePublic && user.name !== null && !isForcedPrivate(user);
}

// Applies the sub-flags to a user's profile fields. Assumes 'canViewProfile' has already passed.
// The sub-flags are applied as if the profile were public, so owners previewing a private profile see what others would.
export function toPublicProfileSummary(
    user: PublicUserRow,
): Omit<PublicProfileSummary, 'name'> & { name: string | null } {
    return {
        id: user.id,
        name: user.name,
        createdAt: user.createdAt.toISOString(),
        image: user.profilePhotoPublic ? user.image : null,
        bio: user.bioPublic ? user.bio : null,
        bodyWeight: user.bodyWeightPublic ? user.bodyWeight : null,
        liftCount: user.liftsPublic ? user._count.lifts : null,
    };
}

// Converts a lift for display on a public profile.
// For bodyweight exercises (weightCoefficient !== null) the stored 'weight' is calculated from the lifter's body weight
// (and for a coefficient of 0, it IS their body weight), so 'weight' & 'oneRepMax' would leak a private body weight.
// When body weight is private, those are hidden too, leaving reps & added weight.
export function toPublicLift(lift: PublicLiftRow, bodyWeightPublic: boolean): PublicLift {
    const hideWeight = !bodyWeightPublic && lift.exercise.weightCoefficient !== null;
    return {
        id: lift.id,
        reps: lift.reps,
        time: lift.time.toISOString(),
        weight: hideWeight ? null : lift.weight,
        oneRepMax: hideWeight ? null : lift.oneRepMax,
        bodyWeight: bodyWeightPublic ? lift.bodyWeight : null,
        addedWeight: lift.addedWeight,
        note: lift.notePublic ? lift.note : null,
        onMachine: lift.machineId !== null,
        cableRatio: lift.cableRatio,
        exercise: {
            name: lift.exercise.name,
            URLSlug: lift.exercise.URLSlug,
            category: lift.exercise.category,
            weightCoefficient: lift.exercise.weightCoefficient,
        },
    };
}

// Weight (or estimated 1RM) used to compare lifts. Cable lifts are adjusted for their pulleys, e.g. 200lb at 2:1 feels like
// 100lb. The ratio counts as 1:1 if it's not known.
function getComparableWeight(weight: number, { cableRatio, exercise }: PublicLift): number {
    return usesCableRatio(exercise.category) ? weight / (cableRatio ?? 1) : weight;
}

// Whether lift 'a' is a better PR than lift 'b' for the same exercise: highest estimated 1RM (adjusted for pulleys),
// or if hidden (bodyweight exercises with a private body weight), highest added weight then most reps
function isBetterLift(a: PublicLift, b: PublicLift): boolean {
    if (a.oneRepMax !== null && b.oneRepMax !== null) {
        return getComparableWeight(a.oneRepMax, a) > getComparableWeight(b.oneRepMax, b);
    }
    const aAdded = a.addedWeight ?? 0;
    const bAdded = b.addedWeight ?? 0;
    return aAdded !== bAdded ? aAdded > bAdded : a.reps > b.reps;
}

// Whether lift 'a' is heavier than lift 'b' for the same exercise (see 'isHeavierLift'), also adjusted for pulleys. If hidden,
// it's by added weight, like above.
function isHeavierPublicLift(a: PublicLift, b: PublicLift): boolean {
    const isHidden = a.weight === null || b.weight === null;
    const getWeight = (lift: PublicLift) =>
        isHidden ? (lift.addedWeight ?? 0) : getComparableWeight(lift.weight ?? 0, lift);
    return isHeavierLift({ weight: getWeight(a), reps: a.reps }, { weight: getWeight(b), reps: b.reps });
}

// Best lift for each exercise, sorted by exercise name. The earliest is kept if tied, like '/api/lifts/all'. Uses lifts from 'toPublicLift', so hidden weights don't affect them.
function getPersonalRecords(lifts: PublicLift[], isBetter: (a: PublicLift, b: PublicLift) => boolean): PublicLift[] {
    const best = new Map<string, PublicLift>();
    for (const lift of lifts.toReversed()) {
        const current = best.get(lift.exercise.URLSlug);
        if (current === undefined || isBetter(lift, current)) {
            best.set(lift.exercise.URLSlug, lift);
        }
    }
    return [...best.values()].sort((a, b) =>
        a.exercise.name.localeCompare(b.exercise.name, undefined, { sensitivity: 'base' }),
    );
}

// Only includes the lifts which are displayed, as users may have thousands. 'lifts' must be sorted newest first.
function toPublicProfileLifts(lifts: PublicLift[]): PublicProfileLifts {
    return {
        prs: getPersonalRecords(lifts, isBetterLift),
        heaviest: getPersonalRecords(lifts, isHeavierPublicLift),
        recent: lifts.slice(0, RECENT_LIFTS_LIMIT),
    };
}

// Builds the full profile for '/api/users/[id]'. Assumes 'canViewProfile' has already passed.
// 'lifts' should only be fetched when 'user.liftsPublic' is true, or for the profile's owner. They are ignored otherwise.
export function toPublicProfile(user: PublicUserRow, lifts: PublicLiftRow[], viewerId: string | null): PublicProfile {
    const isOwnProfile = viewerId !== null && user.id === viewerId;
    // Owners see private lifts in full, as no one else can. Public lifts are shown as others see them.
    const showBodyWeight = user.liftsPublic ? user.bodyWeightPublic : isOwnProfile;
    return {
        ...toPublicProfileSummary(user),
        lifts:
            user.liftsPublic || isOwnProfile
                ? toPublicProfileLifts(lifts.map((lift) => toPublicLift(lift, showBodyWeight)))
                : null,
        liftCount: user.liftsPublic || isOwnProfile ? user._count.lifts : null,
        liftsPublic: user.liftsPublic,
        isOwnProfile,
        // Others can only ever see public profiles
        profilePublic: isOwnProfile ? user.profilePublic && !isForcedPrivate(user) : true,
    };
}
