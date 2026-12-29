'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Flag, Send, X } from 'lucide-react';
import { MAX_REPORT_LENGTH } from '@/lib/constants';
import { fetchJson } from '@/lib/fetchJson';
import type { CreateReportRequest, ReportType } from '@/lib/models';
import { checkReportDetails, normalizeReportDetails } from '@/lib/reportChecks';
import { withSignInRedirect } from '@/lib/signInRedirect';
import ActionButton from '@/app/components/ActionButton';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';

interface ReportButtonProps {
    type: ReportType;
    userId: string; // The user being reported
    liftId?: string; // The note's lift, only for 'Note'
}

const BUTTON_CLASS =
    'flex w-fit flex-row items-center gap-1 text-xs text-stone-600 underline hover:cursor-pointer hover:text-black';

// Button for reporting part of another user's profile to admins, which opens a form for adding details
const ReportButton = ({ type, userId, liftId }: ReportButtonProps) => {
    const id = useId();
    const { status } = useSession();
    const pathname = usePathname();

    const [isOpen, setIsOpen] = useState(false);
    const [details, setDetails] = useState('');
    const [errors, setErrors] = useState<string[]>([]);
    const [sending, setSending] = useState(false);
    const [isSent, setIsSent] = useState(false);

    async function handleSend() {
        if (sending) return;
        const check = checkReportDetails(details);
        if (!check.status) {
            setErrors(check.errors);
            return;
        }

        setSending(true);
        setErrors([]);
        const body: CreateReportRequest = { type, userId, liftId, details };
        const { ok, data } = await fetchJson('/api/reports/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        setSending(false);

        if (!ok) {
            setErrors(data.details?.details ?? [data.error ?? 'Something went wrong. Try again later.']);
            return;
        }
        setIsSent(true);
    }

    const name = type.toLowerCase();
    const label = (
        <>
            <Flag size={12} />
            Report {name}
        </>
    );

    if (status === 'loading') return null;
    if (status === 'unauthenticated') {
        return (
            <Link href={withSignInRedirect('/login', pathname)} className={BUTTON_CLASS}>
                {label}
                <span className="sr-only"> (sign in first)</span>
            </Link>
        );
    }
    if (isSent) {
        return (
            <p role="status" className="text-left text-sm text-green-800">
                Report sent. Thanks for letting us know.
            </p>
        );
    }
    if (!isOpen) {
        return (
            <button type="button" className={BUTTON_CLASS} onClick={() => setIsOpen(true)}>
                {label}
            </button>
        );
    }

    const length = normalizeReportDetails(details).length;

    return (
        <div className="flex w-full flex-col rounded-md border-2 border-black bg-white p-3 text-left">
            <label htmlFor={`${id}-details`} className="font-semibold">
                {type === 'Profile'
                    ? "What's wrong with this profile, or their username? (optional)"
                    : `What's wrong with this ${name}? (optional)`}
            </label>
            <textarea
                rows={3}
                autoFocus // Only displayed after pressing a button to write here
                id={`${id}-details`}
                {...getErrorProps(id, errors)}
                className={`w-full resize-y rounded-md border-2 bg-white p-2 ${errors.length > 0 ? 'border-red-600' : 'border-black'}`}
                value={details}
                onChange={(e) => {
                    setDetails(e.target.value);
                    setErrors([]);
                }}
            />
            <div className={`text-right text-xs ${length > MAX_REPORT_LENGTH ? 'text-red-700' : 'text-stone-600'}`}>
                {length}/{MAX_REPORT_LENGTH}
            </div>
            <p className="text-xs text-stone-600">
                We&apos;ll see your username and email address with your report. The person you&apos;re reporting
                won&apos;t.
            </p>
            <FieldErrors compact id={id} errors={errors} />
            <div className="mt-2 flex flex-row gap-2">
                <ActionButton
                    small
                    label="Send report"
                    icon={<Send size={16} />}
                    disabled={sending}
                    loading={sending}
                    onClick={handleSend}
                />
                <ActionButton
                    small
                    label="Cancel"
                    icon={<X size={16} />}
                    disabled={sending}
                    loading={false}
                    onClick={() => {
                        setIsOpen(false);
                        setErrors([]);
                    }}
                />
            </div>
        </div>
    );
};

export default ReportButton;
