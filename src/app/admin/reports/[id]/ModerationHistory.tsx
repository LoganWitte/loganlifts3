import type { ModerationRecord } from '@/lib/models';
import { ACTION_LABELS, formatReports, formatTime, formatUntil } from '../moderationText';

// What admins decided about a user before, newest first, so repeated problems are easy to see
const ModerationHistory = ({ history }: { history: ModerationRecord[] }) => {
    if (history.length === 0) return <p>No decisions have been made about this user before.</p>;

    return (
        <ul className="flex w-full flex-col rounded-md border-2 border-black bg-white px-3">
            {history.map((record) => (
                <li key={record.id} className="border-b border-stone-300 py-2 text-sm wrap-anywhere last:border-b-0">
                    <p className="font-semibold">
                        {record.actions.length === 0
                            ? 'Dismissed'
                            : record.actions
                                  .map((action) =>
                                      action === 'ForcePrivate'
                                          ? `${ACTION_LABELS[action]} ${formatUntil({ until: record.forcedPrivateUntil })}`
                                          : ACTION_LABELS[action],
                                  )
                                  .join(', ')}
                    </p>
                    {record.endedAt !== null && <p>Private ended early or replaced {formatTime(record.endedAt)}</p>}
                    {record.reason !== null && <p className="whitespace-pre-wrap">Reason: {record.reason}</p>}
                    {record.oldUsername !== null && <p>Username was: {record.oldUsername}</p>}
                    {record.oldBio !== null && <p className="whitespace-pre-wrap">Bio was: {record.oldBio}</p>}
                    {record.hiddenNotes.map((note, i) => (
                        <p key={i} className="whitespace-pre-wrap">
                            Note: {note}
                        </p>
                    ))}
                    <p className="text-xs text-stone-600">
                        {formatTime(record.createdAt)}, by {record.adminName ?? 'a deleted admin'}, for{' '}
                        {formatReports(record.reportCount, record.reportTypes)}
                    </p>
                </li>
            ))}
        </ul>
    );
};

export default ModerationHistory;
