'use client'

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import Link from 'next/link';
import { FaGlobe, FaLock } from 'react-icons/fa6';
import { fetchJson } from '@/lib/fetchJson';
import type { PrivacySettings } from '@/lib/models';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// Settings which only apply while the profile is public, as [setting, label, start of the message after saving]
const PUBLIC_SETTINGS = [
    ["profilePhotoPublic", "Make profile photo public", "Profile photo is"],
    ["bioPublic", "Make bio public", "Bio is"],
    ["bodyWeightPublic", "Make body weight public", "Body weight is"],
    ["liftsPublic", "Make lifts public", "Lifts are"],
] as const;

// 'Privacy settings' section of '/account'
const PrivacySettingsForm = () => {

    const { data: session, update } = useSession();
    const user = session?.user;
    const hasUsername: boolean = !!user?.name;

    // Values returned by '/api/account/privacy' after saving. These take priority over the session values,
    // so a stale value is never displayed while (or if) the session is still refreshing.
    const [saved, setSaved] = useState<PrivacySettings | null>(null);
    const { loading, message, start, succeed, fail } = useFormStatus();

    // Defaults match the database defaults
    const current: PrivacySettings = saved ?? {
        profilePublic: user?.profilePublic ?? false,
        profilePhotoPublic: user?.profilePhotoPublic ?? true,
        bioPublic: user?.bioPublic ?? true,
        bodyWeightPublic: user?.bodyWeightPublic ?? false,
        liftsPublic: user?.liftsPublic ?? false,
    };

    // A profile can't be made public without a username
    const usernameNeeded = !hasUsername && !current.profilePublic;

    // Sends privacy setting changes to '/api/account/privacy', displaying the result
    // The new values are shown immediately, reverting if saving fails
    async function handleChange(changes: Partial<PrivacySettings>, successMessage: string) {

        const previous = current;
        setSaved({ ...current, ...changes });

        start();
        const { ok, data } = await fetchJson('/api/account/privacy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(changes),
        });

        // Displays error / success from above endpoint
        if (!ok) {
            setSaved(previous);
            fail(data.error ?? "Something went wrong. Try again later.");
            return;
        }

        setSaved({
            profilePublic: data.profilePublic,
            profilePhotoPublic: data.profilePhotoPublic,
            bioPublic: data.bioPublic,
            bodyWeightPublic: data.bodyWeightPublic,
            liftsPublic: data.liftsPublic,
        });
        // The settings can be saved with a warning, which is displayed in red as the user needs to act on it
        if (data.warning) fail(successMessage, data.warning);
        else succeed(successMessage);
        await update(); // Updates { data, status } ('useSession')
    }

    return (
        // A form only so 'autoComplete="off"' stops browsers (e.g. Firefox) restoring the controls' disabled / checked
        // state after a reload, which wouldn't match the server-rendered HTML (hydration mismatch). Nothing is submitted.
        <form
            id="privacy"
            className="scroll-mt-4 flex flex-col mb-3 min-w-[80%]"
            autoComplete="off"
            onSubmit={(e) => e.preventDefault()}
        >

            <h2 className="flex flex-row justify-center sm:text-lg mx-4 font-bold">
                Privacy settings:
            </h2>

            {/* 'w-0 min-w-full' fills the section's width without widening it */}
            <div className="w-0 min-w-full px-4 text-sm text-stone-600">
                A private profile is hidden from everyone, including your username.
                The settings below only apply once your profile is public.
            </div>

            {/* Saves immediately when clicked */}
            <AccountButton
                loading={loading}
                disabled={loading || usernameNeeded}
                onClick={() => handleChange(
                    { profilePublic: !current.profilePublic },
                    current.profilePublic ? "Your profile is now private." : "Your profile is now public."
                )}
            >
                {current.profilePublic ? <FaLock className="scale-160 ml-2 mr-4" /> : <FaGlobe className="scale-160 ml-2 mr-4" />}
                {current.profilePublic ? "Make profile private" : "Make profile public"}
            </AccountButton>

            {usernameNeeded && (
                <div className="w-0 min-w-full px-4 mt-1 text-xs text-stone-600">
                    Set a username in &quot;Update username&quot; before making your profile public.
                </div>
            )}

            {/* Each saves immediately when toggled. Greyed out (but keeping their values) while the profile is private. */}
            {PUBLIC_SETTINGS.map(([key, label, messagePrefix]) => {
                const cursor = !current.profilePublic ? "hover:cursor-not-allowed" : loading ? "hover:cursor-wait" : "hover:cursor-pointer";
                return (
                    <label
                        key={key}
                        className={`flex flex-row items-center gap-2 mx-4 mt-2 text-left sm:text-lg font-medium
                            ${!current.profilePublic ? "opacity-50" : ""} ${cursor}`}
                    >
                        <input
                            type="checkbox"
                            className={`accent-orange-500 scale-125 ${cursor}`}
                            checked={current[key]}
                            disabled={loading || !current.profilePublic}
                            onChange={(e) => handleChange(
                                { [key]: e.target.checked },
                                `${messagePrefix} now ${e.target.checked ? "public" : "private"}.`
                            )}
                        />
                        {label}
                    </label>
                );
            })}

            <FormOutput message={message} />

            {user?.id && (
                <Link
                    className="mx-4 text-blue-700 underline sm:no-underline hover:underline mt-1"
                    href={`/profiles/${user.id}`}
                >
                    View your profile
                </Link>
            )}

        </form>
    );
}

export default PrivacySettingsForm;
