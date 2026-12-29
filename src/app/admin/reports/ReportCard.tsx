'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { Check, EyeOff, Trash2, UserX } from 'lucide-react';
import { fetchJson } from '@/lib/fetchJson';
import type { AdminReport, ReportAction, ResolveReportRequest } from '@/lib/models';
import ActionButton from '@/app/components/ActionButton';
import FieldErrors from '@/app/components/FieldErrors';

interface ReportCardProps {
    report: AdminReport;
    // Called with every report which was closed & a success message
    onResolved: (deletedIds: string[], message: string) => void;
}

// Text written by a user. Displayed as plain text only. Line breaks are kept, and links aren't clickable.
const UserText = ({ label, text }: { label: string; text: string }) => (
    <div className="mt-2">
        <span className="text-xs text-stone-600">{label}</span>
        <p className="rounded-md border border-stone-400 bg-stone-100 p-2 text-sm wrap-anywhere whitespace-pre-wrap">
            {text}
        </p>
    </div>
);

const ReportCard = ({ report, onResolved }: ReportCardProps) => {
    const id = useId();
    const { type, reporter, reportedUser, content, currentContent, isVisible } = report;
    const [loadingAction, setLoadingAction] = useState<ReportAction | null>(null);
    const [error, setError] = useState('');

    const userName = reportedUser.name ?? '(no username)';

    async function resolve(action: ReportAction, message: string, confirmation?: string) {
        if (loadingAction !== null) return;
        if (confirmation !== undefined && !window.confirm(confirmation)) return;

        setLoadingAction(action);
        setError('');
        const body: ResolveReportRequest = { id: report.id, action };
        const { ok, data } = await fetchJson('/api/reports/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        setLoadingAction(null);

        if (!ok) {
            setError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        onResolved(data.deletedIds, message);
    }

    const name = type.toLowerCase();

    return (
        <div className="flex w-full flex-col rounded-md border-2 border-black bg-white p-3 text-left">
            <h2 className="text-lg font-bold wrap-anywhere">
                {/* A private profile's page can only be seen by its owner */}
                <Link href={`/profiles/${reportedUser.id}`} className="text-blue-700 underline">
                    {userName}
                </Link>
                &apos;s {name}
            </h2>
            <div className="text-xs wrap-anywhere text-stone-600">
                {[reportedUser.email, report.exerciseName !== null ? `on a lift for ${report.exerciseName}` : null]
                    .filter((text) => text !== null)
                    .join(', ')}
            </div>

            {content !== null && <UserText label={`The ${name} when it was reported`} text={content} />}
            {content !== null && currentContent !== null && currentContent !== content && (
                <UserText label={`The ${name} now`} text={currentContent} />
            )}
            {report.details !== null && <UserText label="Details from the reporter" text={report.details} />}

            <p className="mt-2 text-sm wrap-anywhere">
                {!isVisible && (
                    <strong>
                        {type !== 'Profile' && currentContent === null
                            ? `The ${name} has been removed since. `
                            : `Other users can't see this ${name} now. `}
                    </strong>
                )}
                Reported by {reporter.name ?? '(no username)'}
                {reporter.email !== null && ` (${reporter.email})`} on {new Date(report.createdAt).toLocaleString()}
            </p>

            <div className="mt-3 flex flex-row flex-wrap gap-2">
                {type === 'Note' && isVisible && (
                    <ActionButton
                        label="Make note private"
                        icon={<EyeOff size={18} />}
                        disabled={loadingAction !== null}
                        loading={loadingAction === 'hideNote'}
                        onClick={() => resolve('hideNote', `Made ${userName}'s note private.`)}
                    />
                )}
                {type === 'Bio' && currentContent !== null && (
                    <ActionButton
                        label="Remove bio"
                        icon={<Trash2 size={18} />}
                        disabled={loadingAction !== null}
                        loading={loadingAction === 'removeBio'}
                        onClick={() =>
                            resolve(
                                'removeBio',
                                `Removed ${userName}'s bio.`,
                                `Remove ${userName}'s bio? This can't be undone.`,
                            )
                        }
                    />
                )}
                {(type !== 'Profile' || isVisible) && (
                    <ActionButton
                        label="Make profile private"
                        icon={<UserX size={18} />}
                        disabled={loadingAction !== null}
                        loading={loadingAction === 'hideProfile'}
                        onClick={() => resolve('hideProfile', `Made ${userName}'s profile private.`)}
                    />
                )}
                <ActionButton
                    label="Dismiss"
                    icon={<Check size={18} />}
                    disabled={loadingAction !== null}
                    loading={loadingAction === 'dismiss'}
                    onClick={() => resolve('dismiss', `Dismissed a report about ${userName}.`)}
                />
            </div>
            <FieldErrors id={`${id}-errors`} errors={error !== '' ? [error] : []} />
        </div>
    );
};

export default ReportCard;
