// Shared (client & server) validation and normalization for reports

import { MAX_REPORT_LENGTH } from '@/lib/constants';
import type { CheckResponse } from '@/lib/credentialChecks';
import { normalizeNote } from '@/lib/noteChecks';

// Cleaned up like notes. An empty result means nothing was added.
export const normalizeReportDetails = normalizeNote;

// Checks a report's details after normalizing them. Also used for the reason an admin gives a user. Profanity is allowed, as they may quote what's being reported.
export function checkReportDetails(details: string): CheckResponse {
    const errors: string[] = [];
    if (normalizeReportDetails(details).length > MAX_REPORT_LENGTH) {
        errors.push(`Details must be no more than ${MAX_REPORT_LENGTH} characters long.`);
    }
    return { status: errors.length === 0, errors };
}
