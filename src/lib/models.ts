// This file is to contain the types & related information for the models related to lifts, exercises, and more.
// These models must be synchronous with the content found in 'schema.prisma'.
// Note that the types represent what is returned from a 'fetch' call client-side, not exactly what is contained in the database for each model.
// Notably, this includes DateTime objects, which are first returned as 'Date' from the 'prisma.find...*' call (in server-side API calls).
// Then, after the 'fetch' call they are converted to string objects, as represented here.

// Supported categories of exercises
export type Category = 'Barbell' | 'Bodyweight' | 'Dumbbell' | 'Machine' | 'Cable' | 'Kettlebell';
// Used in form inputs for searching for exercise based on exercise type / category
export const CATEGORY_OPTIONS = ['Any Category', 'Barbell', 'Bodyweight', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell'];

// Supported muscles that an exercise can be recorded to engage
// "Whole Body" means that every listed body part is engaged
// NOTE: "Whole Body" must be referenced as "Whole_Body" when interacting with Prisma, as Prisma enums do not support multi-word identifiers
// However, as seen in schema.prisma, it uses "@map("Whole Body")", meaning it will be returned as "Whole Body" from "prisma.find...*" searches
// This also applies to "Upper Back" and "Lower Back"
export type bodyPart =
    | 'Whole Body'
    | 'Chest'
    | 'Upper Back'
    | 'Lower Back'
    | 'Shoulders'
    | 'Biceps'
    | 'Triceps'
    | 'Forearms'
    | 'Quads'
    | 'Hamstrings'
    | 'Calves'
    | 'Glutes'
    | 'Abductors'
    | 'Adductors'
    | 'Core';
// Used in form inputs for searching for exercise based on muscle used
export const BODY_PART_OPTIONS = [
    'Any Body Part',
    'Whole Body',
    'Chest',
    'Upper Back',
    'Lower Back',
    'Shoulders',
    'Biceps',
    'Triceps',
    'Forearms',
    'Quads',
    'Hamstrings',
    'Calves',
    'Glutes',
    'Abductors',
    'Adductors',
    'Core',
];

// An "Exercise" is a unique setup / variation of a setup which trains
// certain muscles and has a trackable amount of weight & reps able to be completed
export type Exercise = {
    id: string; // String @id @default(cuid())
    // userId & User relation are optional, allowing for global exercises.
    // Cleared when an exercise is approved, making it global.
    userId: string | null; // String? - User? @relation(fields: [userId], references: [id], onDelete: Cascade)
    name: string; // String
    description: string | null; // String | null
    URLSlug: string; // String
    bodyParts: bodyPart[]; // BodyPart[]
    category: Category; // Category
    tags: string[]; // String[]
    // Represents the coefficient for added weight to be used in calculations for 1RM
    // null in the case of traditional exercises (barbell, dumbbell, etc.)
    // 0 in the case of non-calculable loads on exercises like crunches
    // number > 0 in the case of calculable loads like pull-ups or push-ups
    // Reference schema.prisma for examples
    weightCoefficient: number | null; // Float > 0 | null
    // Set to false when an exercise is approved or rejected.
    // Cannot be true whilst isApproved or isRejected are true.
    isSuggested: boolean; // Boolean @default(false)
    isApproved: boolean; // Boolean @default(false)
    isRejected: boolean; // Boolean @default(false)
    createdAt: string; // DateTime @default(now())
    updatedAt: string; // DateTime @updatedAt
};

// The user-editable fields of an "Exercise", as sent to '/api/exercises/create' and '/api/exercises/update'.
// Validated & normalized using 'lib/exerciseChecks.ts'.
export type ExerciseFields = Pick<
    Exercise,
    'name' | 'description' | 'bodyParts' | 'category' | 'tags' | 'weightCoefficient'
>;

// The user's own details about an exercise, which only they can see
export type ExerciseUserData = {
    isFavorite: boolean; // Boolean @default(false)
    note: string | null; // String | null
};

// Request body for '/api/exercises/userdata'. Omitted fields keep their current values.
export type UpdateExerciseUserDataRequest = {
    exerciseId: string;
    isFavorite?: boolean;
    note?: string | null; // null or empty removes the note
};

// Request body for '/api/exercises/create'
// 'isApproved' may only be true for admins, which creates the exercise as global & approved immediately (no owned copy).
export type CreateExerciseRequest = ExerciseFields & {
    isSuggested?: boolean;
    isApproved?: boolean;
};

// Request body for '/api/exercises/update'
// Contains the complete editable exercise, overwriting all editable fields. Omitted flags keep their current values.
// 'isSuggested' may only be changed by the exercise's owner. 'isApproved' & 'isRejected' may only be changed by admins.
export type UpdateExerciseRequest = ExerciseFields & {
    id: string;
    isSuggested?: boolean;
    isApproved?: boolean;
    isRejected?: boolean;
};

// Request body for '/api/exercises/delete'
export type DeleteExerciseRequest = {
    id: string;
};

// An "Exercise" as returned by '/api/exercises/getsuggested' (admin only).
// 'suggestedBy' is the owner of suggested & rejected exercises.
// 'suggestedBy' is null for global exercises (approved or un-approved), as they no longer have an owner.
export type SuggestedExercise = Exercise & {
    suggestedBy: { name: string | null; email: string | null } | null;
};

// A "Lift" is a single set of a given exercise, for example a set of 8 reps with 135lbs on bench press.
export type Lift = {
    id: string; // String @id @default(cuid())
    userId: string; // String - User @relation(fields: [userId], references: [id], onDelete: Cascade)
    exerciseId: string; // String - Exercise @relation(fields: [exerciseId], references: [id], onDelete: Cascade)
    // All weights are stored in pounds.
    // For traditional exercises, the weight entered by the user.
    // For bodyweight exercises, the equivalent weight calculated server-side using 'calculateLiftWeight' (lib/liftChecks.ts).
    weight: number; // Float > 0
    reps: number; // Int > 0
    // Calculated server-side using the "Recommended" formula. Other formulas may be used client-side (e.g. rep table).
    oneRepMax: number; // Float > 0
    // bodyWeight is always available to be recorded.
    // It will default to the user's recorded bodyWeight value. Always saved for bodyweight exercises, using that value if
    // none was entered ('getLiftBodyWeight' in lib/liftChecks.ts). Only older lifts may be missing it.
    // This value can be set in '/account'.
    // This value will also be updated at log-time if the lift being logged happened after the
    // user's body weight was last set (User 'bodyWeightUpdatedAt'), and the user has 'bodyWeightAutoUpdate' on.
    bodyWeight: number | null; // Float > 0 | null
    addedWeight: number | null; // Float > 0 | null
    time: string; // DateTime - when the lift is logged
    note: string | null; // String | null
    // Whether others can see 'note', if the user's profile & lifts are also public
    notePublic: boolean; // Boolean @default(false)
    machineId: string | null; // String? - Machine. null if none was chosen, or it was deleted.
    cableRatio: number | null; // Float >= 1 | null - e.g. 2 for 2:1. null if not known.
    createdAt: string; // DateTime @default(now())
    updatedAt: string; // DateTime @updatedAt
};

// The user-editable fields of a "Lift", as sent to '/api/lifts/create' and '/api/lifts/update'.
// Validated & normalized using 'lib/liftChecks.ts'.
// - weight: only used for traditional exercises (weightCoefficient === null), ignored otherwise.
// - addedWeight: only allowed for bodyweight exercises (weightCoefficient !== null). 0 is treated as null.
// - time: ISO date string. Omit to use the current time.
// - note: null or empty for no note. Omit to leave unchanged ('notePublic' is then ignored).
// - notePublic: whether others can see 'note'. Omit for a private note.
export type LiftFields = {
    weight?: number | null;
    reps: number;
    bodyWeight?: number | null;
    addedWeight?: number | null;
    time?: string | null;
    note?: string | null;
    notePublic?: boolean;
    // Omitting these when updating a lift leaves them unchanged
    machineId?: string | null; // Only for machine & cable exercises
    cableRatio?: number | null; // Only for cable exercises
};

// One of the user's machines, from '/api/machines/get'
export type Machine = {
    id: string;
    name: string;
};

// Request body for '/api/lifts/create'
export type CreateLiftRequest = LiftFields & {
    exerciseId: string;
    id?: string; // Chosen by the client, so sending a lift again doesn't log it twice
    isRestore?: boolean; // Whether this undoes the lift's deletion
};

// Request body for '/api/lifts/update'
// Contains the complete editable lift, overwriting all editable fields. A lift's exercise cannot be changed.
export type UpdateLiftRequest = LiftFields & {
    id: string;
};

// Request body for '/api/lifts/delete'
export type DeleteLiftRequest = {
    id: string;
    isUndo?: boolean; // Whether this undoes logging the lift
    previousBodyWeight?: { bodyWeight: number | null; bodyWeightUpdatedAt: string | null } | null; // From '/api/lifts/create'
};

// Response from '/api/lifts/create' and '/api/lifts/update'
// 'bodyWeightUpdated' is true if the user's account body weight was auto-updated to a different value (client should refresh its session).
export type LiftResponse = {
    ok: true;
    lift: Lift;
    bodyWeightUpdated: boolean;
};

// A lift on '/lifts', where the user sees all of their own lifts, including those on custom exercises
export type MyLift = Pick<
    Lift,
    | 'id'
    | 'weight'
    | 'reps'
    | 'oneRepMax'
    | 'bodyWeight'
    | 'addedWeight'
    | 'time'
    | 'note'
    | 'notePublic'
    | 'machineId'
    | 'cableRatio'
> & {
    exercise: {
        id: string;
        name: string;
        URLSlug: string | null; // null if its page is no longer available to the user (e.g. an un-approved global exercise)
        weightCoefficient: number | null;
        category: Category;
    };
};

// Response from '/api/lifts/all'. 'prs', 'heaviest', 'total' & 'firstTime' are only included when loading from the newest lift.
export type MyLiftsResponse = {
    ok: true;
    lifts: MyLift[]; // Newest first
    hasMore: boolean; // Whether there are older lifts
    prs?: MyLift[]; // Best lift for each exercise, machine & cable ratio, sorted by exercise name
    heaviest?: MyLift[]; // Like 'prs', but the heaviest regardless of reps, labelled '1RM'
    total?: number;
    firstTime?: string | null; // Time of the oldest lift
};

// Response from '/api/lifts/recent'
export type RecentLiftsResponse = {
    ok: true;
    lifts: MyLift[]; // The last lift for each exercise, newest first
};

// Response from '/api/lifts/muscles'
export type MuscleLiftsResponse = {
    ok: true;
    lifts: { time: string; bodyParts: bodyPart[] }[]; // One for each lift, in no particular order
};

// Response from '/api/account/bodyweight/history'. All weights are in pounds.
export type BodyWeightHistoryResponse = {
    ok: true;
    entries: { id: string; weight: number; time: string }[]; // Set from '/account', which can be deleted
    liftWeights: { weight: number; time: string }[]; // Saved with lifts
};

// Response from '/api/account/export': everything the site stores about the user, except for passwords & sign-in tokens.
// All weights are in pounds.
export type AccountExport = {
    exportedAt: string;
    account: {
        username: string | null;
        email: string | null;
        createdAt: string;
        profilePhoto: string | null; // URL
        bio: string | null;
        bodyWeight: number | null;
        bodyWeightAutoUpdate: boolean;
        prefersKgs: boolean;
        privacy: PrivacySettings;
        linkedSignIns: string[]; // e.g. ['google']
    };
    // Newest first
    lifts: (Pick<
        Lift,
        'time' | 'weight' | 'reps' | 'oneRepMax' | 'bodyWeight' | 'addedWeight' | 'note' | 'notePublic' | 'cableRatio'
    > & { exercise: string; machine: string | null })[];
    machines: string[];
    bodyWeights: { weight: number; time: string }[]; // Those set from '/account'
    exercises: { exercise: string; isFavorite: boolean; note: string | null }[]; // Favorites & notes
    customExercises: ExerciseFields[];
    reports: { type: ReportType; details: string | null; createdAt: string }[]; // Those the user sent
    // What admins did after reports about the user
    moderation: Pick<
        ModerationRecord,
        'actions' | 'reason' | 'oldUsername' | 'oldBio' | 'hiddenNotes' | 'forcedPrivateUntil' | 'createdAt'
    >[];
};

// What can be reported on a user's public profile: all of it (including their username), their bio, their photo, or a note
// on one of their lifts
export type ReportType = 'Profile' | 'Bio' | 'Note' | 'Photo';

// Request body for '/api/reports/create'
export type CreateReportRequest = {
    type: ReportType;
    userId: string; // The reported user
    liftId?: string; // The note's lift, only for 'Note'
    details: string; // May be empty
};

// What admins can do about a user. Matches the enum in 'schema.prisma'.
export type ModerationAction = 'RemovePhoto' | 'RemoveBio' | 'ResetUsername' | 'HideNotes' | 'ForcePrivate';

// Request body for '/api/reports/resolve'. Without any actions, the reports are dismissed.
export type ResolveReportsRequest = {
    userId: string;
    reportsUntil: string | null; // 'lastReportAt' from '/api/reports/user', so reports the admin hasn't seen stay open
    removePhoto?: boolean;
    removeBio?: boolean;
    resetUsername?: boolean;
    hideNotes?: string[]; // Ids of the notes' lifts
    forcePrivateHours?: number | null; // null is permanent. Omit to leave the profile as it is.
    reason?: string; // Shown to the user
};

// Whether an admin has made a profile private, & until when (null is permanent)
export type ForcedPrivate = { until: string | null };

// A user on '/admin/reports'
export type ReportedUser = {
    id: string;
    name: string | null;
    email: string | null;
    reportCount: number; // Open reports about them
    reportTypes: ReportType[];
    oldestReport: string | null;
    moderationCount: number; // Times action was taken against them before
    forcedPrivate: ForcedPrivate | null;
};

// Response from '/api/reports/get'
export type ReportedUsersResponse = {
    ok: true;
    users: ReportedUser[];
    total: number; // On every page
    perPage: number;
};

// Everything reported about one thing, e.g. a user's bio
export type ReportGroup = {
    type: ReportType;
    liftId: string | null; // Only for 'Note'
    exerciseName: string | null; // The note's exercise, or null if its lift was deleted
    currentContent: string | null; // The bio, note, or photo's URL now, or null if it was removed. Always null for 'Profile'.
    isVisible: boolean; // Whether other users can see it now
    count: number;
    reports: {
        id: string;
        content: string | null; // Like 'currentContent', but when it was reported
        details: string | null;
        createdAt: string;
        reporter: { name: string | null; email: string | null };
    }[]; // Newest first. May be fewer than 'count'.
};

// An admin's decision about a user, in the past
export type ModerationRecord = {
    id: string;
    actions: ModerationAction[]; // Empty if the reports were dismissed
    reason: string | null;
    reportCount: number;
    reportTypes: ReportType[];
    oldUsername: string | null;
    oldBio: string | null;
    hiddenNotes: string[];
    forcedPrivateUntil: string | null;
    endedAt: string | null;
    createdAt: string;
    adminName: string | null;
};

// Response from '/api/reports/user'
export type ReportedUserDetails = {
    ok: true;
    user: {
        id: string;
        name: string | null;
        email: string | null;
        image: string | null;
        bio: string | null;
        createdAt: string;
        isVisible: boolean; // Whether other users can see their profile
        forcedPrivate: ForcedPrivate | null;
    };
    groups: ReportGroup[];
    reportCount: number;
    lastReportAt: string | null;
    history: ModerationRecord[]; // Newest first
};

// Something an admin did, as shown to the user on '/account'
export type AccountNotice = {
    id: string;
    actions: ModerationAction[];
    reason: string | null;
    createdAt: string;
    forcedPrivateUntil: string | null; // null is permanent
    isActive: boolean; // Whether 'ForcePrivate' still applies
};

// A user's privacy settings, as stored on the 'User' model & sent to / returned by '/api/account/privacy'.
// A private profile (profilePublic = false) hides everything, including the username.
// The other flags keep their values while the profile is private, and only apply once it is public.
export type PrivacySettings = {
    profilePublic: boolean; // Boolean @default(false)
    profilePhotoPublic: boolean; // Boolean @default(true)
    bioPublic: boolean; // Boolean @default(true)
    bodyWeightPublic: boolean; // Boolean @default(false)
    liftsPublic: boolean; // Boolean @default(false)
};
export const PRIVACY_SETTING_KEYS = [
    'profilePublic',
    'profilePhotoPublic',
    'bioPublic',
    'bodyWeightPublic',
    'liftsPublic',
] as const;

// Request body for '/api/account/privacy'. Any subset of the flags; omitted flags keep their current values.
export type UpdatePrivacyRequest = Partial<PrivacySettings>;

// Request body for '/api/account/preferences/useKgs'. Sets the user's preferred unit (User 'prefersKgs').
export type UpdateUnitPreferenceRequest = {
    useKgs: boolean; // true for kilograms, false for pounds
};

// One user as returned by '/api/users/get'. Fields are null when private or unset.
// Built only by 'toPublicProfileSummary' (lib/profileServer.ts), which applies every privacy rule.
export type PublicProfileSummary = {
    id: string;
    name: string;
    createdAt: string; // "Account age": displayed as "Member since <date>"
    image: string | null;
    bio: string | null;
    bodyWeight: number | null; // pounds
    liftCount: number | null; // null when lifts are private; counts lifts on approved global exercises only
};

// A lift as shown on a public profile. Never includes 'userId' or 'exerciseId'.
// Only lifts on approved global exercises are shown, so custom exercise names stay private.
export type PublicLift = {
    id: string;
    reps: number;
    time: string;
    weight: number | null; // null for bodyweight exercises when body weight is private
    oneRepMax: number | null; // null for bodyweight exercises when body weight is private
    bodyWeight: number | null; // null when body weight is private
    addedWeight: number | null;
    note: string | null; // null unless the user made it public
    onMachine: boolean; // Whether the user chose a machine. Its name is always private.
    cableRatio: number | null;
    exercise: { name: string; URLSlug: string; category: Category; weightCoefficient: number | null };
};

// The lifts displayed on a public profile. 'liftCount' has the total.
export type PublicProfileLifts = {
    prs: PublicLift[]; // Best lift for each exercise, sorted by exercise name
    heaviest: PublicLift[]; // Like 'prs', but the heaviest regardless of reps, labelled '1RM'
    recent: PublicLift[]; // Newest first, limited to the most recent (RECENT_LIFTS_LIMIT in lib/profileServer.ts)
};

// A single profile as returned by '/api/users/[id]'.
// The owner may view their own profile while it is private. They see exactly what others would see once it is public,
// except for their lifts, which they can always see.
export type PublicProfile = Omit<PublicProfileSummary, 'name'> & {
    name: string | null; // Only null when the owner views their own profile without a username
    lifts: PublicProfileLifts | null; // null when lifts are private, unless 'isOwnProfile'
    liftsPublic: boolean; // Whether others can see 'lifts'
    isOwnProfile: boolean;
    profilePublic: boolean; // Always true unless 'isOwnProfile'
};
