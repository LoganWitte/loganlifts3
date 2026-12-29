'use client';

import { useSession } from 'next-auth/react';
import { useId, useState } from 'react';
import { FaUser } from 'react-icons/fa6';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { checkUsername } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// 'Update username' section of '/account'
const UsernameForm = () => {
    const errorId = useId();
    const { update } = useSession();

    const [newUsername, setNewUsername] = useState('');
    const [errors, setErrors] = useState<string[]>([]);
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    async function handleSubmit() {
        // Checks validity of username field
        const usernameCheck = checkUsername(newUsername);
        setErrors(usernameCheck.errors);
        if (!usernameCheck.status) {
            clear();
            return;
        }

        // Updates username using '/api/account/username' endpoint
        start();
        const { ok, data } = await fetchJson('/api/account/username', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ newUsername }),
        });

        // Displays error / success from above endpoint
        if (!ok) {
            fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }

        succeed('Username successfully updated.');
        setNewUsername('');
        await update(); // Updates { data, status } ('useSession')
    }

    return (
        <form
            id="username"
            className="mb-2 flex min-w-[80%] scroll-mt-4 flex-col"
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                handleSubmit();
            }}
        >
            <h2 className="mx-4 flex flex-row justify-center font-bold sm:text-lg">Update username:</h2>

            <input
                type="text"
                {...getErrorProps(errorId, errors)}
                className={`mx-4 mt-1 flex flex-row justify-center rounded-md border-2 p-2 ${errors.length > 0 ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                aria-label="New username"
                placeholder="New username"
                value={newUsername}
                onChange={(e) => {
                    setNewUsername(e.target.value);
                    setErrors([]);
                    clear();
                }}
            />

            <FieldErrors id={errorId} errors={errors} />

            <AccountButton loading={loading}>
                <FaUser className="mr-4 ml-2 scale-160" />
                Update username
            </AccountButton>

            <FormOutput message={message} />
        </form>
    );
};

export default UsernameForm;
