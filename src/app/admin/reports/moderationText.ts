// Text shared by the admin pages for reports, & the notices about them on '/account'

import type { ForcedPrivate, ModerationAction, ReportType } from '@/lib/models';

export const ACTION_LABELS: Record<ModerationAction, string> = {
    RemovePhoto: 'Removed photo',
    RemoveBio: 'Removed bio',
    ResetUsername: 'Reset username',
    HideNotes: 'Made notes private',
    ForcePrivate: 'Made profile private',
};

export function formatTime(time: string): string {
    return new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

// e.g. "until Dec 30, 2026, 5:00 PM", or "permanently"
export function formatUntil({ until }: ForcedPrivate): string {
    return until === null ? 'permanently' : `until ${formatTime(until)}`;
}

// e.g. "1 report", "3 reports (bio, photo)"
export function formatReports(count: number, types: ReportType[]): string {
    const names = types.length > 0 ? ` (${types.map((type) => type.toLowerCase()).join(', ')})` : '';
    return `${count} ${count === 1 ? 'report' : 'reports'}${names}`;
}
