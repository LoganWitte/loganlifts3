'use client';

import { signOut, useSession } from 'next-auth/react';
import { useId, useState } from 'react';
import { FaUserXmark } from 'react-icons/fa6';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { clearDrafts } from '@/lib/drafts';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// 'Delete account' section of '/account'
const DeleteAccountForm = () => {
    const errorId = useId();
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
        let error = '';
        if (confirmTarget === null) {
            error = 'Account still loading. Try again in a moment.';
        } else if (input.length === 0) {
            error = hasUsername ? 'Username missing.' : 'Email address missing.';
        } else if (input !== confirmTarget) {
            error = hasUsername ? 'Username does not match.' : 'Email address does not match.';
        }

        // Handles error with confirmation field
        clear();
        setErrors(error !== '' ? [error] : []);
        if (error !== '') return;

        const confirmed = window.confirm(
            `Are you sure you would like to permanently delete your account "${confirmTarget}"? This also deletes all of your logged lifts and custom exercises. This action is permanent and cannot be undone.`,
        );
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
            fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }

        succeed('Account deleted. Signing out...');
        clearDrafts();
        // Signs out & returns to the home page, as the account no longer exists
        // If that fails, the session still ends by itself, as the account can't be found
        await signOut({ redirectTo: '/' }).catch(() => succeed('Account deleted.'));
    }

    return (
        <form
            id="delete-account"
            className="mb-3 flex min-w-[80%] scroll-mt-4 flex-col"
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                handleSubmit();
            }}
        >
            <h2 className="mx-4 flex flex-row justify-center font-bold sm:text-lg">Delete account:</h2>

            {/* 'w-0 min-w-full' fills the form's width without widening it */}
            <div className="w-0 min-w-full px-4 text-sm text-stone-600">
                Type your {hasUsername ? 'username' : 'email address'}
                {confirmTarget !== null && (
                    <>
                        {' '}
                        (&quot;<span className="font-bold">{confirmTarget}</span>&quot;)
                    </>
                )}{' '}
                to confirm. This permanently deletes your account, your logged lifts, and your custom exercises.
            </div>

            <input
                type="text"
                autoComplete="off"
                {...getErrorProps(errorId, errors)}
                className={`mx-4 mt-1 flex flex-row justify-center rounded-md border-2 p-2 ${errors.length > 0 ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                aria-label={hasUsername ? 'Username' : 'Email address'}
                placeholder={hasUsername ? 'Username' : 'Email address'}
                value={confirmation}
                onChange={(e) => {
                    setConfirmation(e.target.value);
                    setErrors([]);
                    clear();
                }}
            />

            <FieldErrors id={errorId} errors={errors} />

            <AccountButton loading={loading}>
                <FaUserXmark className="mr-4 ml-2 scale-160" />
                Delete account
            </AccountButton>

            <FormOutput message={message} />
        </form>
    );
};

export default DeleteAccountForm;
