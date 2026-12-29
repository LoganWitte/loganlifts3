'use client';

import { useSession } from 'next-auth/react';
import { useId, useState } from 'react';
import Link from 'next/link';
import { FaKey } from 'react-icons/fa6';
import FieldErrors from '@/app/components/FieldErrors';
import { checkPassword } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';
import PasswordInput from './PasswordInput';

// 'Update password' section of '/account'
// Users without a password (e.g. who sign in with Google) can set one, without entering an old password
const PasswordForm = () => {
    const errorId = useId();
    const { data: session, update } = useSession();
    const email: string | null = session?.user?.email || null;
    const hasPassword: boolean = session?.user?.hasPassword ?? false;

    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [oldPasswordErrors, setOldPasswordErrors] = useState<string[]>([]);
    const [newPasswordErrors, setNewPasswordErrors] = useState<string[]>([]);
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    async function handleSubmit() {
        // Checks validity of input fields, displaying their errors
        const oldPasswordMissing = hasPassword && oldPassword.length === 0;
        const newPasswordCheck = checkPassword(newPassword);
        setOldPasswordErrors(oldPasswordMissing ? ['Old password missing.'] : []);
        setNewPasswordErrors(newPasswordCheck.errors);

        // Returns before hitting API if any inputs are invalid
        if (oldPasswordMissing || !newPasswordCheck.status) {
            clear();
            return;
        }

        // Updates password using '/api/account/password' endpoint
        start();
        const { ok, data } = await fetchJson('/api/account/password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                currentPassword: hasPassword ? oldPassword : null,
                newPassword,
            }),
        });

        // Displays error / success from above endpoint
        if (!ok) {
            fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }

        succeed(
            data.signedOutOthers
                ? 'Password successfully updated. Your other devices have been signed out.'
                : 'Password successfully updated.',
        );
        setOldPassword('');
        setNewPassword('');
        await update(); // Updates { data, status } ('useSession')
    }

    return (
        <form
            id="password"
            className="mb-3 flex min-w-[80%] scroll-mt-4 flex-col"
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                handleSubmit();
            }}
        >
            <h2 className="mx-4 mb-1 flex flex-row justify-center font-bold sm:text-lg">Update password:</h2>

            {hasPassword && (
                <PasswordInput
                    label="Old password"
                    autoComplete="current-password"
                    className="mx-4"
                    value={oldPassword}
                    errors={oldPasswordErrors}
                    errorId={`${errorId}-old`}
                    onChange={(value) => {
                        setOldPassword(value);
                        setOldPasswordErrors([]);
                        clear();
                    }}
                />
            )}

            <FieldErrors id={`${errorId}-old`} errors={oldPasswordErrors} />

            <PasswordInput
                label="New password"
                autoComplete="new-password"
                className="mx-4 mt-2"
                value={newPassword}
                errors={newPasswordErrors}
                errorId={`${errorId}-new`}
                onChange={(value) => {
                    setNewPassword(value);
                    setNewPasswordErrors([]);
                    clear();
                }}
            />

            <FieldErrors id={`${errorId}-new`} errors={newPasswordErrors} />

            <AccountButton loading={loading}>
                <FaKey className="mr-4 ml-2 scale-160" />
                Update password
            </AccountButton>

            <FormOutput message={message} />

            {hasPassword && (
                <Link
                    className="mx-4 mt-1 text-blue-700 underline hover:underline sm:no-underline"
                    href={`/reset-password/request${email !== null ? '?email=' + encodeURIComponent(email) : ''}`}
                >
                    Forgot Password?
                </Link>
            )}
        </form>
    );
};

export default PasswordForm;
