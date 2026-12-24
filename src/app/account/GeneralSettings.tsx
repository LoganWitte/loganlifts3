'use client';

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import UnitToggle from '@/app/components/UnitToggle';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import FormOutput from './FormOutput';

// 'General settings' section of '/account'
const GeneralSettings = () => {
    const { data: session, update } = useSession();
    const { setUseKgs } = useUnitContext();

    // Value returned by '/api/account/preferences/useKgs' after saving. Takes priority over the session value,
    // so a stale value is never displayed while (or if) the session is still refreshing.
    const [saved, setSaved] = useState<boolean | null>(null);
    const { loading, message, start, succeed, fail } = useFormStatus();

    // Defaults to pounds, matching the database default
    const prefersKgs: boolean = saved ?? session?.user?.prefersKgs ?? false;

    // Saves the preferred unit immediately, and switches the displayed unit to match. Reverts both if saving fails.
    async function handleUnitChange(newPrefersKgs: boolean) {
        if (loading || newPrefersKgs === prefersKgs) return;

        const previous = prefersKgs;
        setSaved(newPrefersKgs);
        setUseKgs(newPrefersKgs);

        start();
        const { ok, data } = await fetchJson('/api/account/preferences/useKgs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ useKgs: newPrefersKgs }),
        });

        // Displays error / success from above endpoint
        if (!ok) {
            setSaved(previous);
            setUseKgs(previous);
            fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }

        setSaved(data.prefersKgs);
        succeed(`Weights are now shown in ${data.prefersKgs ? 'kilograms' : 'pounds'} by default.`);
        await update(); // Updates { data, status } ('useSession')
    }

    return (
        <div id="general-settings" className="mb-3 flex min-w-[80%] scroll-mt-4 flex-col">
            <h2 className="mx-4 mb-1 flex flex-row justify-center font-bold sm:text-lg">General settings:</h2>

            {/* Saves immediately when toggled */}
            <div
                className={`mx-4 flex flex-row flex-wrap items-center justify-center gap-x-3 ${loading ? 'hover:cursor-wait' : ''}`}
            >
                <span className="mb-2 font-medium sm:text-lg">Preferred unit:</span>
                <UnitToggle
                    falseString="Pounds"
                    trueString="Kilograms"
                    value={prefersKgs}
                    setValue={handleUnitChange}
                />
            </div>

            {/* 'w-0 min-w-full' fills the section's width without widening it */}
            <div className="w-0 min-w-full px-4 text-xs text-stone-600">
                Used for weights across the site each time you visit. Unit toggles on other pages only change it until
                you reload.
            </div>

            <FormOutput message={message} />
        </div>
    );
};

export default GeneralSettings;
