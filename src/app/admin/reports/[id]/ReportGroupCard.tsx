'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { ReportGroup } from '@/lib/models';
import { getProfilePhotoLoader } from '@/lib/profilePhotoLoader';
import { formatTime } from '../moderationText';

const REPORTS_SHOWN = 5; // Until 'Show more' is pressed

// Text written by a user. Displayed as plain text only. Line breaks are kept, and links aren't clickable.
const UserText = ({ label, text }: { label: string; text: string }) => (
    <div className="mt-2">
        <span className="text-xs text-stone-600">{label}</span>
        <p className="rounded-md border border-stone-400 bg-stone-100 p-2 text-sm wrap-anywhere whitespace-pre-wrap">
            {text}
        </p>
    </div>
);

// Every report about one thing, e.g. a user's bio
const ReportGroupCard = ({ group }: { group: ReportGroup }) => {
    const { type, currentContent, reports } = group;
    const [shownCount, setShownCount] = useState(REPORTS_SHOWN);
    const name = type.toLowerCase();

    // What it was when reported, if that's different from now
    const oldContents = [...new Set(reports.map((report) => report.content))].filter(
        (content) => content !== null && content !== currentContent,
    ) as string[];

    return (
        <div className="flex w-full flex-col rounded-md border-2 border-black bg-white p-3">
            <h3 className="font-bold sm:text-lg">
                {type} ({group.count} {group.count === 1 ? 'report' : 'reports'})
            </h3>
            {group.exerciseName !== null && (
                <span className="text-xs text-stone-600">On a lift for {group.exerciseName}</span>
            )}

            {type === 'Photo' ? (
                <>
                    {currentContent !== null && (
                        <Image
                            className="mt-2 border border-black"
                            loader={getProfilePhotoLoader(currentContent)}
                            src={currentContent}
                            alt="The photo now"
                            width={200}
                            height={200}
                        />
                    )}
                    {/* Photos are deleted once they're replaced, so older ones can't be displayed */}
                    {oldContents.length > 0 && currentContent !== null && (
                        <p className="mt-1 text-sm">They changed their photo after some of these reports.</p>
                    )}
                </>
            ) : (
                <>
                    {currentContent !== null && <UserText label={`The ${name} now`} text={currentContent} />}
                    {oldContents.map((content) => (
                        <UserText key={content} label={`The ${name} when it was reported`} text={content} />
                    ))}
                </>
            )}
            {!group.isVisible && (
                <p className="mt-2 text-sm font-semibold">
                    {type !== 'Profile' && currentContent === null
                        ? `The ${name} has been removed since.`
                        : `Other users can't see this ${name} now.`}
                </p>
            )}

            <ul className="mt-2 flex flex-col border-t border-stone-300">
                {reports.slice(0, shownCount).map((report) => (
                    <li key={report.id} className="border-b border-stone-300 py-1 text-sm last:border-b-0">
                        {report.details !== null ? (
                            <p className="wrap-anywhere whitespace-pre-wrap">{report.details}</p>
                        ) : (
                            <p className="text-stone-600">No details.</p>
                        )}
                        <span className="text-xs wrap-anywhere text-stone-600">
                            {report.reporter.name ?? '(no username)'}
                            {report.reporter.email !== null && ` (${report.reporter.email})`},{' '}
                            {formatTime(report.createdAt)}
                        </span>
                    </li>
                ))}
            </ul>
            {reports.length > shownCount ? (
                <button
                    type="button"
                    className="w-fit text-sm text-blue-700 underline hover:cursor-pointer"
                    onClick={() => setShownCount(reports.length)}
                >
                    Show {reports.length - shownCount} more
                </button>
            ) : (
                group.count > reports.length && (
                    <p className="text-sm text-stone-600">And {group.count - reports.length} older reports.</p>
                )
            )}
        </div>
    );
};

export default ReportGroupCard;
