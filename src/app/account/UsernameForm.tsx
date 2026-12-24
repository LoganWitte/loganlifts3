'use client'

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { FaUser } from 'react-icons/fa6';
import FieldErrors from '@/app/components/FieldErrors';
import { checkUsername } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// 'Update username' section of '/account'
const UsernameForm = () => {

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
            fail(data.error ?? "Something went wrong. Try again later.");
            return;
        }

        succeed("Username successfully updated.");
        setNewUsername("");
        await update(); // Updates { data, status } ('useSession')
    }

    return (
        <form
            id="username"
            className="scroll-mt-4 flex flex-col mb-2 min-w-[80%]"
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                handleSubmit();
            }}
        >

            <h2 className="flex flex-row justify-center sm:text-lg mx-4 font-bold">
                Update username:
            </h2>

            <input
                type="text"
                className={`
                    flex flex-row justify-center p-2 mx-4 rounded-md border-2 mt-1
                    ${errors.length > 0 ? "border-red-600 text-red-700" : "border-black text-black"}
                `}
                aria-label="New username"
                placeholder="New username"
                value={newUsername}
                onChange={(e) => {
                    setNewUsername(e.target.value);
                    setErrors([]);
                    clear();
                }}
            />

            <FieldErrors errors={errors} />

            <AccountButton loading={loading}>
                <FaUser className="scale-160 ml-2 mr-4" />
                Update username
            </AccountButton>

            <FormOutput message={message} />

        </form>
    );
}

export default UsernameForm;
