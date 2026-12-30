export const MIN_USERNAME_LENGTH = 1;
export const MAX_USERNAME_LENGTH = 20;
export const MAX_BIO_LENGTH = 500;
export const MAX_BIO_LINES = 10;
export const MIN_EMAIL_LENGTH = 5; // a@b.c
export const MAX_EMAIL_LENGTH = 254; // RFC 5321 limit
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 100;
export const PASSWORD_ATTEMPTS_WINDOW_MINUTES = 15; // See lib/passwordAttemptsServer.ts
export const TOO_MANY_PASSWORDS_ERROR = `Too many wrong passwords. Try again in ${PASSWORD_ATTEMPTS_WINDOW_MINUTES} minutes.`;
// See lib/emailLimitServer.ts
export const TOO_MANY_EMAILS_ERROR = 'Too many emails have been requested from your network. Try again later.';

export const VERIFICATION_LINK_EXPIRY_HOURS = 24; // New accounts expire with their link (see 'deleteExpiredAccounts')
export const VERIFICATION_LINK_EXPIRY_MS = VERIFICATION_LINK_EXPIRY_HOURS * 60 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000; // 1m / 60s
export const EMAIL_CHANGE_CODE_LENGTH = 6; // Digits
export const EMAIL_CHANGE_EXPIRY_MINUTES = 30;
export const MAX_EMAIL_CHANGE_ATTEMPTS = 5; // Codes which can be entered before a new one is needed
export const SITE_URL = 'https://loganlifts.app';
export const CONTACT_EMAIL = 'loganlifts@proton.me'; // Shown publicly
export const MIN_EXERCISE_NAME_LENGTH = 1;
export const MAX_EXERCISE_NAME_LENGTH = 100;
export const MAX_EXERCISE_DESCRIPTION_LENGTH = 500;
export const MAX_EXERCISE_TAG_LENGTH = 30;
export const MAX_EXERCISE_TAG_COUNT = 10;
export const MAX_SUGGESTIONS_PER_HOUR = 20; // Exercises suggested by each user, as an admin reviews every one
export const MAX_MACHINE_NAME_LENGTH = 40;
export const MAX_MACHINES = 50; // Per user
export const MAX_CABLE_RATIO = 10; // 10:1
export const MAX_NOTE_LENGTH = 1000;
export const MAX_REPORT_LENGTH = 1000;
export const MAX_REPORTS_PER_DAY = 10; // Per user
export const MAX_REPORT_EMAILS_PER_DAY = 20; // For every report, so they can't use up the site's daily emails
export const DEFAULT_FORCED_PRIVATE_HOURS = 24;
export const MAX_FORCED_PRIVATE_HOURS = 365 * 24;
export const MAX_BODY_WEIGHT = 1500; // lbs, sanity cap for body weight input
export const MAX_PHOTO_FILE_SIZE_MB = 4; // Vercel rejects requests over 4.5MB, before they reach the API route
export const MAX_LIFT_WEIGHT = 3000; // lbs, sanity cap for total weight calculation
export const MIN_LIFT_YEAR = 1950; // Earliest year a lift can be logged in, to catch mistyped years
export const MAX_TABLE_REPS = 1000; // Highest rep count in 'Equivalent Lifts' tables, as very long tables freeze the page

//Converts a string to a URL-friendly slug
export function convertToSlug(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/[\s\_]+/g, '-') // Replace spaces/underscores with hyphen
        .replace(/[^a-z0-9\-]+/g, '') // Remove all non-alphanumeric except hyphen
        .replace(/\-+/g, '-') // Collapse multiple hyphens
        .replace(/^\-+|\-+$/g, ''); // Trim hyphens from start/end
}
