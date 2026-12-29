'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Check } from 'lucide-react';
import { CONTACT_EMAIL } from '@/lib/constants';
import { fetchJson } from '@/lib/fetchJson';
import type { AccountNotice } from '@/lib/models';
import ActionButton from '@/app/components/ActionButton';
import { formatTime, formatUntil } from '@/app/admin/reports/moderationText';

// What each action means for the user
function getMessages({ actions, forcedPrivateUntil, isActive }: AccountNotice): string[] {
    return actions.map((action) => {
        switch (action) {
            case 'RemovePhoto':
                return 'Your profile photo was removed.';
            case 'RemoveBio':
                return 'Your bio was removed.';
            case 'ResetUsername':
                return 'Your username was reset. You can choose a new one below.';
            case 'HideNotes':
                return 'One or more of your public notes on lifts were made private.';
            case 'ForcePrivate':
                return isActive
                    ? `Your profile was made private ${formatUntil({ until: forcedPrivateUntil })}. You can't make it public during this time.`
                    : 'Your profile was made private for a time, which has now ended.';
        }
    });
}

// Tells the user what an admin did to their account after a report. Displays nothing for most users.
const AccountNotices = () => {
    const { status } = useSession();
    const [notices, setNotices] = useState<AccountNotice[]>([]);

    useEffect(() => {
        if (status !== 'authenticated') return;
        let cancelled = false;
        // If they can't be loaded, they're displayed on the next visit
        fetchJson('/api/account/notices').then(({ ok, data }) => {
            if (ok && !cancelled) setNotices(data.notices);
        });
        return () => {
            cancelled = true;
        };
    }, [status]);

    async function handleClose(id: string) {
        const { ok } = await fetchJson('/api/account/notices', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
        });
        if (ok) setNotices((current) => current.filter((notice) => notice.id !== id));
    }

    return notices.map((notice) => (
        // 'w-0 min-w-full' fills the page's width without widening it
        <section
            key={notice.id}
            aria-label={`Notice from ${formatTime(notice.createdAt)}`}
            className="mb-3 flex w-0 min-w-full flex-col gap-1 rounded-md border-2 border-red-700 bg-red-50 p-3 text-left text-sm sm:text-base"
        >
            <h2 className="font-bold">An admin changed your account</h2>
            {getMessages(notice).map((message) => (
                <p key={message}>{message}</p>
            ))}
            {notice.reason !== null && (
                <p className="wrap-anywhere whitespace-pre-wrap">
                    <span className="font-semibold">Reason:</span> {notice.reason}
                </p>
            )}
            <p className="text-xs text-stone-600">
                {formatTime(notice.createdAt)}. If you think this is a mistake, email{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
                    {CONTACT_EMAIL}
                </a>
                .
            </p>
            {/* Stays until it ends otherwise, as it explains why their profile can't be public */}
            {!notice.isActive && (
                <div className="flex">
                    <ActionButton
                        small
                        label="Close"
                        icon={<Check size={16} />}
                        disabled={false}
                        loading={false}
                        onClick={() => handleClose(notice.id)}
                    />
                </div>
            )}
        </section>
    ));
};

export default AccountNotices;
