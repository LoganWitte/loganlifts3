'use client';

import { useSession } from 'next-auth/react';
import { useId, useState } from 'react';
import { FaCheck, FaEnvelope, FaXmark } from 'react-icons/fa6';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { EMAIL_CHANGE_CODE_LENGTH, EMAIL_CHANGE_EXPIRY_MINUTES } from '@/lib/constants';
import { checkEmail } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';
import PasswordInput from './PasswordInput';

// 'Change email' section of '/account'. First asks for the new email, then for the code sent to it.
const EmailForm = () => {
    const errorId = useId();
    const { data: session, update } = useSession();
    const hasPassword: boolean = session?.user?.hasPassword ?? false;

    const [newEmail, setNewEmail] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [emailErrors, setEmailErrors] = useState<string[]>([]);
    const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
    const [codeErrors, setCodeErrors] = useState<string[]>([]);
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    // Email waiting for its code, or null. Values returned by the API take priority over the session's, which are used if
    // the user returns to this page (e.g. the installed app reloads after they check their inbox).
    const [savedPending, setSavedPending] = useState<{ value: string | null } | null>(null);
    const pendingEmail: string | null =
        savedPending !== null ? savedPending.value : (session?.user?.pendingEmail ?? null);

    async function handleRequest() {
        const emailCheck = checkEmail(newEmail);
        const passwordMissing = hasPassword && password.length === 0;
        setEmailErrors(emailCheck.errors);
        setPasswordErrors(passwordMissing ? ['Current password missing.'] : []);
        if (!emailCheck.status || passwordMissing) {
            clear();
            return;
        }

        start();
        const { ok, data } = await fetchJson('/api/account/email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ newEmail, currentPassword: hasPassword ? password : null }),
        });

        if (!ok) {
            setEmailErrors(data.details?.email ?? []);
            setPasswordErrors(data.details?.password ?? []);
            // Errors for a field are already displayed under it
            if (data.details) fail();
            else fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }

        setSavedPending({ value: data.pendingEmail });
        setPassword('');
        setCode('');
        setCodeErrors([]);
        succeed("Code sent. Check your spam folder if you can't find it.");
    }

    async function handleConfirm() {
        if (code.trim().length === 0) {
            clear();
            setCodeErrors(['Code missing.']);
            return;
        }

        start();
        const { ok, data } = await fetchJson('/api/account/email/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code }),
        });

        if (!ok) {
            setCode('');
            if (data.ended) setSavedPending({ value: null });
            fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }

        setSavedPending({ value: null });
        setNewEmail('');
        setCode('');
        succeed(`Email changed to ${data.email}. Use it the next time you sign in.`);
        await update(); // Updates { data, status } ('useSession')
    }

    async function handleCancel() {
        start();
        const { ok, data } = await fetchJson('/api/account/email', { method: 'DELETE' });
        if (!ok) {
            fail(data.error ?? 'Something went wrong. Try again later.');
            return;
        }
        setSavedPending({ value: null });
        setCode('');
        setCodeErrors([]);
        succeed('Your email was not changed.');
    }

    return (
        <form
            id="email"
            className="mb-2 flex min-w-[80%] scroll-mt-4 flex-col"
            noValidate // Errors are displayed under each field instead
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                if (pendingEmail === null) handleRequest();
                else handleConfirm();
            }}
        >
            <h2 className="mx-4 flex flex-row justify-center font-bold sm:text-lg">Change email:</h2>

            {pendingEmail === null ? (
                <>
                    <input
                        type="email"
                        autoComplete="email"
                        {...getErrorProps(`${errorId}-email`, emailErrors)}
                        className={`mx-4 mt-1 rounded-md border-2 p-2 ${emailErrors.length > 0 ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                        aria-label="New email"
                        placeholder="New email"
                        value={newEmail}
                        onChange={(e) => {
                            setNewEmail(e.target.value);
                            setEmailErrors([]);
                            clear();
                        }}
                    />
                    <FieldErrors id={`${errorId}-email`} errors={emailErrors} />

                    {hasPassword && (
                        <>
                            <PasswordInput
                                label="Current password"
                                autoComplete="current-password"
                                className="mx-4 mt-2"
                                value={password}
                                errors={passwordErrors}
                                errorId={`${errorId}-password`}
                                onChange={(value) => {
                                    setPassword(value);
                                    setPasswordErrors([]);
                                    clear();
                                }}
                            />
                            <FieldErrors id={`${errorId}-password`} errors={passwordErrors} />
                        </>
                    )}

                    <AccountButton loading={loading}>
                        <FaEnvelope className="mr-4 ml-2 scale-160" />
                        Send code
                    </AccountButton>

                    {/* 'w-0 min-w-full' fills the form's width without widening it */}
                    <div className="mt-1 w-0 min-w-full px-4 text-left text-xs text-stone-600">
                        We&apos;ll send a code to your new email to confirm it&apos;s yours. If you sign in with Google
                        or GitHub, that will keep working.
                    </div>
                </>
            ) : (
                <>
                    <div className="w-0 min-w-full px-4 text-center wrap-anywhere">
                        Enter the {EMAIL_CHANGE_CODE_LENGTH}-digit code sent to{' '}
                        <span className="font-bold">{pendingEmail}</span>. It expires {EMAIL_CHANGE_EXPIRY_MINUTES}{' '}
                        minutes after it was sent.
                    </div>
                    <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        {...getErrorProps(`${errorId}-code`, codeErrors)}
                        className={`mx-4 mt-1 rounded-md border-2 p-2 text-center text-xl tracking-widest ${codeErrors.length > 0 ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                        aria-label="Code"
                        placeholder="Code"
                        value={code}
                        onChange={(e) => {
                            setCode(e.target.value);
                            setCodeErrors([]);
                            clear();
                        }}
                    />
                    <FieldErrors id={`${errorId}-code`} errors={codeErrors} />

                    <AccountButton loading={loading}>
                        <FaCheck className="mr-4 ml-2 scale-160" />
                        Change email
                    </AccountButton>
                    <AccountButton loading={loading} onClick={handleCancel}>
                        <FaXmark className="mr-4 ml-2 scale-160" />
                        Cancel or start over
                    </AccountButton>
                </>
            )}

            <FormOutput message={message} />
        </form>
    );
};

export default EmailForm;
