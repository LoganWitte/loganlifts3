'use client';

import { useId, useState, type ReactNode } from 'react';
import { Check, Gavel } from 'lucide-react';
import { DEFAULT_FORCED_PRIVATE_HOURS, MAX_FORCED_PRIVATE_HOURS, MAX_REPORT_LENGTH } from '@/lib/constants';
import { fetchJson } from '@/lib/fetchJson';
import type { ReportedUserDetails, ResolveReportsRequest } from '@/lib/models';
import { checkReportDetails } from '@/lib/reportChecks';
import ActionButton from '@/app/components/ActionButton';
import FieldErrors from '@/app/components/FieldErrors';

interface ActionFormProps {
    details: ReportedUserDetails;
    onDone: (message: string) => void;
}

const UNIT_HOURS = { hours: 1, days: 24 };

const Checkbox = ({
    checked,
    setChecked,
    children,
}: {
    checked: boolean;
    setChecked: (checked: boolean) => void;
    children: ReactNode;
}) => (
    <label className="flex w-fit flex-row items-start gap-2 font-medium hover:cursor-pointer">
        <input
            type="checkbox"
            className="mt-1.5 scale-125 accent-orange-500 hover:cursor-pointer"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
        />
        <span className="wrap-anywhere">{children}</span>
    </label>
);

// Takes one or more actions against a user, or dismisses the reports about them. Either closes every open report.
const ActionForm = ({ details, onDone }: ActionFormProps) => {
    const id = useId();
    const { user, reportCount, groups, lastReportAt } = details;
    const reports = `${reportCount} ${reportCount === 1 ? 'report' : 'reports'}`;

    const [removePhoto, setRemovePhoto] = useState(false);
    const [removeBio, setRemoveBio] = useState(false);
    const [resetUsername, setResetUsername] = useState(false);
    const [hideNotes, setHideNotes] = useState<string[]>([]);
    const [forcePrivate, setForcePrivate] = useState(false);
    const [permanent, setPermanent] = useState(false);
    const [amount, setAmount] = useState(String(DEFAULT_FORCED_PRIVATE_HOURS));
    const [unit, setUnit] = useState<keyof typeof UNIT_HOURS>('hours');
    const [reason, setReason] = useState('');

    const [loading, setLoading] = useState<'apply' | 'dismiss' | null>(null);
    const [errors, setErrors] = useState<string[]>([]);

    const notes = groups.filter((group) => group.type === 'Note' && group.isVisible);
    const hasAction = removePhoto || removeBio || resetUsername || hideNotes.length > 0 || forcePrivate;

    async function send(kind: 'apply' | 'dismiss', body: ResolveReportsRequest, message: string) {
        setLoading(kind);
        setErrors([]);
        const { ok, data } = await fetchJson('/api/reports/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        setLoading(null);
        if (!ok) {
            setErrors([data.error ?? 'Something went wrong. Try again later.']);
            return;
        }
        onDone(message);
    }

    function handleApply() {
        if (!hasAction) {
            setErrors(['Choose at least one action.']);
            return;
        }
        const reasonCheck = checkReportDetails(reason);
        if (!reasonCheck.status) {
            setErrors([`The reason must be no more than ${MAX_REPORT_LENGTH} characters long.`]);
            return;
        }
        const hours = parseFloat(amount) * UNIT_HOURS[unit];
        if (forcePrivate && !permanent && !(hours > 0 && hours <= MAX_FORCED_PRIVATE_HOURS)) {
            setErrors([`Enter a time of up to ${MAX_FORCED_PRIVATE_HOURS / 24} days, or choose permanently.`]);
            return;
        }

        const permanentChanges = [
            removePhoto ? 'their photo' : null,
            removeBio ? 'their bio' : null,
            resetUsername ? 'their username' : null,
        ].filter((name) => name !== null);
        if (
            permanentChanges.length > 0 &&
            !window.confirm(`This removes ${permanentChanges.join(', ')} right away, and can't be undone. Continue?`)
        ) {
            return;
        }

        send(
            'apply',
            {
                userId: user.id,
                reportsUntil: lastReportAt,
                removePhoto,
                removeBio,
                resetUsername,
                hideNotes,
                ...(forcePrivate ? { forcePrivateHours: permanent ? null : hours } : {}),
                reason,
            },
            `Action taken${reportCount > 0 ? `, and closed ${reports}` : ''}. They'll see it on their account page.`,
        );
    }

    return (
        <div className="flex w-full flex-col gap-2 rounded-md border-2 border-black bg-white p-3">
            <h2 className="text-lg font-semibold sm:text-xl">Take action</h2>

            {user.image !== null && (
                <Checkbox checked={removePhoto} setChecked={setRemovePhoto}>
                    Remove their photo
                </Checkbox>
            )}
            {user.bio !== null && (
                <Checkbox checked={removeBio} setChecked={setRemoveBio}>
                    Remove their bio
                </Checkbox>
            )}
            {user.name !== null && (
                <Checkbox checked={resetUsername} setChecked={setResetUsername}>
                    Reset their username to a random one
                </Checkbox>
            )}
            {notes.map(({ liftId, currentContent }) => (
                <Checkbox
                    key={liftId}
                    checked={hideNotes.includes(liftId!)}
                    setChecked={(checked) =>
                        setHideNotes(checked ? [...hideNotes, liftId!] : hideNotes.filter((other) => other !== liftId))
                    }
                >
                    Make their note private: &quot;
                    {currentContent!.length > 60 ? `${currentContent!.slice(0, 60)}...` : currentContent}&quot;
                </Checkbox>
            ))}
            <Checkbox checked={forcePrivate} setChecked={setForcePrivate}>
                {user.forcedPrivate !== null
                    ? 'Change how long their profile is private'
                    : 'Make their profile private'}
            </Checkbox>

            {forcePrivate && (
                <div className="ml-6 flex flex-col gap-2">
                    <div className="flex flex-row gap-2">
                        <input
                            type="number"
                            inputMode="decimal"
                            aria-label="How long"
                            min="1"
                            step="any"
                            disabled={permanent}
                            className="w-24 rounded-md border-2 border-black bg-white p-1 disabled:opacity-40"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                        />
                        <select
                            aria-label="Hours or days"
                            disabled={permanent}
                            className="rounded-md border-2 border-black bg-white p-1 hover:cursor-pointer disabled:opacity-40"
                            value={unit}
                            onChange={(e) => setUnit(e.target.value as keyof typeof UNIT_HOURS)}
                        >
                            <option value="hours">hours</option>
                            <option value="days">days</option>
                        </select>
                    </div>
                    <Checkbox checked={permanent} setChecked={setPermanent}>
                        Permanently
                    </Checkbox>
                    <p className="text-xs text-stone-600">
                        They can&apos;t make it public during this time. Afterwards, it goes back to their own settings.
                    </p>
                </div>
            )}

            <label htmlFor={`${id}-reason`} className="mt-1 font-semibold">
                Reason (optional)
            </label>
            <textarea
                rows={2}
                id={`${id}-reason`}
                className="w-full resize-y rounded-md border-2 border-black bg-white p-2"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
            />
            <p className="text-xs text-stone-600">
                Shown to them on their account page, with what you did. They won&apos;t see who reported them, or that
                it was you.
            </p>

            <div className="flex flex-row flex-wrap gap-2">
                <ActionButton
                    label={reportCount > 0 ? `Apply and close ${reports}` : 'Apply'}
                    icon={<Gavel size={18} />}
                    disabled={loading !== null}
                    loading={loading === 'apply'}
                    onClick={handleApply}
                />
                {reportCount > 0 && (
                    <ActionButton
                        label={`Dismiss ${reports}`}
                        icon={<Check size={18} />}
                        disabled={loading !== null}
                        loading={loading === 'dismiss'}
                        onClick={() => {
                            if (hasAction) {
                                setErrors(['Untick every action to dismiss the reports instead.']);
                                return;
                            }
                            send('dismiss', { userId: user.id, reportsUntil: lastReportAt }, `Dismissed ${reports}.`);
                        }}
                    />
                )}
            </div>
            <FieldErrors id={`${id}-errors`} errors={errors} />
        </div>
    );
};

export default ActionForm;
