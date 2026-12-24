'use client'

import { signOut, useSession } from 'next-auth/react';
import { useState } from 'react';
import { FaUserXmark } from 'react-icons/fa6';
import FieldErrors from '@/app/components/FieldErrors';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// 'Delete account' section of '/account'
const DeleteAccountForm = () => {

    const { data: session } = useSession();
    const hasUsername: boolean = !!session?.user?.name;

    // Value the user must type to delete their account: their username, or their email if they have no username.
    // null while the session is loading.
    const confirmTarget: string | null = (session?.user?.name || session?.user?.email)?.trim() || null;

    const [confirmation, setConfirmation] = useState('');
    const [errors, setErrors] = useState<string[]>([]);
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    async function handleSubmit() {

        // Checks that the user typed their entire username (or email, if they have no username)
        const input = confirmation.trim();
        let error = "";
        if (confirmTarget === null) {
            error = "Account still loading. Try again in a moment.";
        }
        else if (input.length === 0) {
            error = hasUsername ? "Username missing." : "Email address missing.";
        }
        else if (input !== confirmTarget) {
            error = hasUsername ? "Username does not match." : "Email address does not match.";
        }

        // Handles error with confirmation field
        clear();
        setErrors(error !== "" ? [error] : []);
        if (error !== "") return;

        const confirmed = window.confirm(`Are you sure you would like to permanently delete your account "${confirmTarget}"? This also deletes all of your logged lifts and custom exercises. This action is permanent and cannot be undone.`);
        if (!confirmed) return;

        // Deletes account using '/api/account/delete' endpoint
        start();
        const { ok, data } = await fetchJson('/api/account/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ confirmUsername: input }),
        });

        // Displays error / success from above endpoint
        if (!ok) {
            fail(data.error ?? "Something went wrong. Try again later.");
            return;
        }

        succeed("Account deleted. Signing out...");
        // Signs out & returns to the home page, as the account no longer exists
        await signOut({ redirectTo: '/' });
    }

    return (
        <form
            id="delete-account"
            className="scroll-mt-4 flex flex-col mb-3 min-w-[80%]"
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                handleSubmit();
            }}
        >

            <h2 className="flex flex-row justify-center sm:text-lg mx-4 font-bold">
                Delete account:
            </h2>

            {/* 'w-0 min-w-full' fills the form's width without widening it */}
            <div className="w-0 min-w-full px-4 text-sm text-stone-600">
                Type your {hasUsername ? "username" : "email address"}{confirmTarget !== null && <> (&quot;<span className="font-bold">{confirmTarget}</span>&quot;)</>} to confirm.
                This permanently deletes your account, your logged lifts, and your custom exercises.
            </div>

            <input
                type="text"
                autoComplete="off"
                className={`
                    flex flex-row justify-center p-2 mx-4 rounded-md border-2 mt-1
                    ${errors.length > 0 ? "border-red-600 text-red-700" : "border-black text-black"}
                `}
                aria-label={hasUsername ? "Username" : "Email address"}
                placeholder={hasUsername ? "Username" : "Email address"}
                value={confirmation}
                onChange={(e) => {
                    setConfirmation(e.target.value);
                    setErrors([]);
                    clear();
                }}
            />

            <FieldErrors errors={errors} />

            <AccountButton loading={loading}>
                <FaUserXmark className="scale-160 ml-2 mr-4" />
                Delete account
            </AccountButton>

            <FormOutput message={message} />

        </form>
    );
}

export default DeleteAccountForm;
