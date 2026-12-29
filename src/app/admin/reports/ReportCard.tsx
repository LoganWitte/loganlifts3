import Link from 'next/link';
import type { ReportedUser } from '@/lib/models';
import StatusLabel from '@/app/components/StatusLabel';
import { formatReports, formatTime, formatUntil } from './moderationText';

// A user on '/admin/reports', linking to everything reported about them
const ReportCard = ({ user }: { user: ReportedUser }) => {
    return (
        <Link
            href={`/admin/reports/${user.id}`}
            className="flex w-full flex-col rounded-md border-2 border-black bg-white p-3 text-left hover:bg-orange-100"
        >
            <span className="flex flex-row flex-wrap items-center gap-2">
                <span className="text-lg font-bold wrap-anywhere">{user.name ?? '(no username)'}</span>
                {user.forcedPrivate !== null && (
                    <StatusLabel label={`Private ${formatUntil(user.forcedPrivate)}`} color="red" />
                )}
            </span>
            {user.email !== null && <span className="text-xs wrap-anywhere text-stone-600">{user.email}</span>}
            <span className="mt-1 text-sm">
                <span className="font-semibold">
                    {user.reportCount > 0 ? formatReports(user.reportCount, user.reportTypes) : 'No open reports'}
                </span>
                {user.oldestReport !== null && `, oldest ${formatTime(user.oldestReport)}`}
            </span>
            <span className="text-sm">
                {user.moderationCount === 0
                    ? 'No past actions'
                    : `${user.moderationCount} past ${user.moderationCount === 1 ? 'action' : 'actions'}`}
            </span>
        </Link>
    );
};

export default ReportCard;
