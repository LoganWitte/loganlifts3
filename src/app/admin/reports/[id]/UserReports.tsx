'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Unlock } from 'lucide-react';
import { fetchJson } from '@/lib/fetchJson';
import type { ReportedUserDetails } from '@/lib/models';
import { getProfilePhotoLoader } from '@/lib/profilePhotoLoader';
import ActionButton from '@/app/components/ActionButton';
import LoadError from '@/app/components/LoadError';
import { formatMemberSince } from '@/app/profiles/ProfileCard';
import { formatUntil } from '../moderationText';
import ActionForm from './ActionForm';
import ModerationHistory from './ModerationHistory';
import ReportGroupCard from './ReportGroupCard';

// Everything about a reported user: what was reported, past decisions, & a form for taking action
const UserReports = ({ userId }: { userId: string }) => {
    const [details, setDetails] = useState<ReportedUserDetails | null>(null); // null until they load
    const [error, setError] = useState('');
    const [output, setOutput] = useState(''); // Displayed after taking action
    const [unrestricting, setUnrestricting] = useState(false);

    const loadDetails = useCallback(async () => {
        const { ok, data } = await fetchJson(`/api/reports/user?id=${encodeURIComponent(userId)}`);
        setError(ok ? '' : (data.error ?? 'Something went wrong. Try again later.'));
        if (ok) setDetails(data);
    }, [userId]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadDetails();
    }, [loadDetails]);

    async function handleUnrestrict() {
        setUnrestricting(true);
        setOutput('');
        const { ok, data } = await fetchJson('/api/reports/unrestrict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId }),
        });
        setUnrestricting(false);
        if (!ok) {
            setError(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        setOutput('Their profile can be public again, if they chose that.');
        loadDetails();
    }

    const user = details?.user;

    return (
        <div className="flex w-full flex-col items-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <Link
                href="/admin/reports"
                className="mb-2 flex flex-row items-center gap-1 text-sm font-medium underline hover:text-orange-600"
            >
                <ArrowLeft size={16} />
                All reports
            </Link>

            {error !== '' && <LoadError error={error} onRetry={loadDetails} />}
            {details === null || user === undefined ? (
                error === '' && <p className="text-lg">Loading...</p>
            ) : (
                <div className="flex w-full flex-col gap-3 text-left sm:px-4">
                    <div className="flex w-full flex-row items-start gap-3">
                        <Image
                            className="shrink-0 border border-black"
                            loader={getProfilePhotoLoader(user.image)}
                            src={user.image ?? '/default_avatar.webp'}
                            alt={user.image !== null ? 'Their profile image' : 'Blank profile image'}
                            width={96}
                            height={96}
                        />
                        <div className="flex min-w-0 flex-col">
                            <h1 className="text-xl font-semibold wrap-anywhere sm:text-2xl">
                                {user.name ?? '(no username)'}
                            </h1>
                            <span className="text-sm wrap-anywhere">{user.email}</span>
                            <span className="text-sm text-stone-600">{formatMemberSince(user.createdAt)}</span>
                            <span className="text-sm">
                                {user.forcedPrivate !== null
                                    ? `Made private ${formatUntil(user.forcedPrivate)}.`
                                    : user.isVisible
                                      ? 'Their profile is public.'
                                      : 'Their profile is private.'}{' '}
                                {user.isVisible && (
                                    <Link href={`/profiles/${user.id}`} className="text-blue-700 underline">
                                        View profile
                                    </Link>
                                )}
                            </span>
                        </div>
                    </div>
                    {user.forcedPrivate !== null && (
                        <div className="flex">
                            <ActionButton
                                small
                                label="Let their profile be public again"
                                icon={<Unlock size={16} />}
                                disabled={unrestricting}
                                loading={unrestricting}
                                onClick={handleUnrestrict}
                            />
                        </div>
                    )}

                    <p role="status" className="text-sm font-medium text-green-800">
                        {output}
                    </p>

                    <h2 className="text-lg font-semibold sm:text-xl">Open reports ({details.reportCount})</h2>
                    {details.groups.length === 0 && <p>There aren&apos;t any open reports about this user.</p>}
                    {details.groups.map((group) => (
                        <ReportGroupCard key={`${group.type}-${group.liftId}`} group={group} />
                    ))}

                    <h2 className="text-lg font-semibold sm:text-xl">Past decisions ({details.history.length})</h2>
                    <ModerationHistory history={details.history} />

                    {/* Starts again after each decision, or if something changed */}
                    <ActionForm
                        key={`${details.lastReportAt}-${details.history.length}`}
                        details={details}
                        onDone={(message) => {
                            setOutput(message);
                            loadDetails();
                            window.scrollTo({ top: 0 });
                        }}
                    />
                </div>
            )}
        </div>
    );
};

export default UserReports;
