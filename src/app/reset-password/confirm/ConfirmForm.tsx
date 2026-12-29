'use client';

import { signOut, useSession } from 'next-auth/react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState, useCallback, useEffect } from 'react';
import { FaKey, FaEye, FaEyeSlash } from 'react-icons/fa';
import { checkPassword } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import Link from 'next/link';
import { MIN_USERNAME_LENGTH, MAX_USERNAME_LENGTH, MIN_EMAIL_LENGTH, MAX_EMAIL_LENGTH } from '@/lib/constants';
import { checkUsername, checkEmail } from '@/lib/credentialChecks';
import { useRouter } from 'next/navigation';

interface ConfirmFormProps {
    tokenFromStorage: string | undefined;
}

const Page = ({ tokenFromStorage }: ConfirmFormProps) => {
    const searchParams = useSearchParams();
    const { status } = useSession();

    // Pulls data from searchParams
    const name: string | null = searchParams.get('name');
    const email = searchParams.get('email');
    const tokenFromParam = searchParams.get('token');
    const [resetToken, setResetToken] = useState<string | undefined>(
        tokenFromParam !== null && tokenFromParam.length > 0 ? tokenFromParam : tokenFromStorage,
    );

    // Used to remove token from URL bar
    const pathname = usePathname();
    const router = useRouter();

    // Removes token from URL bar (if present) and saves it to sessionStorage, which is cleared when the tab is closed
    // Prevents user from accidentally revealing their token and compromising thier password
    useEffect(() => {
        if (tokenFromParam !== null && tokenFromParam.length > 0) {
            const params = new URLSearchParams(searchParams.toString());
            params.delete('token');
            const query = params.toString();
            const newUrl = query ? `${pathname}?${query}` : pathname;
            router.replace(newUrl); // Not 'push', as the back button would return to the URL with the token

            sessionStorage.setItem('resetToken', tokenFromParam);
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setResetToken(tokenFromParam);
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sanitizes data from searchParams, sets to null if invalid
    // Missing data here will simply not be displayed
    const sanitizedName =
        name !== null &&
        name.length >= MIN_USERNAME_LENGTH &&
        name.length <= MAX_USERNAME_LENGTH &&
        checkUsername(name).status
            ? name
            : null;
    const sanitizedEmail =
        email !== null &&
        email.length >= MIN_EMAIL_LENGTH &&
        email.length <= MAX_EMAIL_LENGTH &&
        checkEmail(email).status
            ? email
            : null;

    // Form inputs
    const [password, setPassword] = useState('');
    const [passwordVisible, setPasswordVisible] = useState(false);

    // Form outputs
    const [passwordHighlighted, setPasswordHighlighted] = useState(false);
    const [submitResponse, setSubmitResponse] = useState<string[]>([]);
    const [responseIsError, setResponseIsError] = useState(false);
    const [linkInvalid, setLinkInvalid] = useState(false); // Whether to offer another email link
    const [completed, setCompleted] = useState(false); // Hides the form, as the link only works once
    const [formLoading, setFormLoading] = useState(false);

    // Handles form submission
    async function handleSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading(true);

        // Clears output fields
        setPasswordHighlighted(false);
        setSubmitResponse([]);
        setLinkInvalid(false);

        // Checks validity of password field
        const passwordCheck = checkPassword(password);

        // Returns & populates 'submitResponse' with errors from password field if necessary
        if (!passwordCheck.status) {
            setSubmitResponse(passwordCheck.errors);
            setPasswordHighlighted(true);
            setResponseIsError(true);
            document.body.style.cursor = 'default';

            setFormLoading(false);
            return;
        }

        // Signs in using 'api\reset-password\confirm\route.ts'
        const result = await fetchJson('/api/reset-password/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                token: resetToken,
                newPassword: password,
            }),
        });

        // Populates 'submitResponse' with either server error or success message
        const data = result.data;
        if (!result.ok) {
            const errorMsg = data.error ?? 'Something went wrong. Try again later.';
            setSubmitResponse([errorMsg]);
            setLinkInvalid(data.linkInvalid === true);
            setResponseIsError(true);
            document.body.style.cursor = 'default';
            setFormLoading(false);
            return;
        }

        // The reset signed out every device, including this one. Updates this page to match, so the sign in link works.
        if (status === 'authenticated') {
            await signOut({ redirect: false }).catch(() => {});
        }

        // The token only works once
        sessionStorage.removeItem('resetToken');

        // Sets success message
        setCompleted(true);
        setSubmitResponse(['Success! Password has been reset, and all devices signed out. Sign in to continue.']);
        setResponseIsError(false);
        document.body.style.cursor = 'default';
        setFormLoading(false);
        return;
    }

    // Updates form inputs when user navigates back to this page and the input fields are pre-filled
    // with their previous values (e.g. after a failed login attempt)
    const passwordInputRef = useCallback(
        (node: HTMLInputElement | null) => {
            if (node !== null && node.value !== password) {
                setPassword(node.value);
            }
        },
        [password],
    );

    return resetToken !== undefined ? (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Reset Password</h1>

            {sanitizedName !== null && (
                <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                    <span className="mr-1 font-bold">Name:</span>
                    {sanitizedName}
                </div>
            )}

            {sanitizedEmail !== null && (
                <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                    <span className="mr-1 font-bold">Email:</span>
                    {sanitizedEmail}
                </div>
            )}

            {!completed && (
                <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                    Enter your new password below and we&apos;ll reset it for you.
                </div>
            )}

            <form
                className="flex flex-col"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (formLoading) return;
                    handleSubmit();
                }}
            >
                {!completed && (
                    <div className="relative mx-4 mb-1 flex flex-row">
                        <input
                            ref={passwordInputRef}
                            type={passwordVisible ? 'text' : 'password'}
                            aria-label="New password"
                            autoComplete="new-password"
                            aria-invalid={passwordHighlighted}
                            className={`flex w-full justify-center rounded-md border-2 p-2 ${passwordHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'}`}
                            placeholder="Password"
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                setPasswordHighlighted(false);
                                setSubmitResponse([]);
                                setLinkInvalid(false);
                                setResponseIsError(false);
                            }}
                        />
                        <button
                            type="button"
                            className="absolute top-1/2 right-2 -translate-y-1/2 scale-125 transform rounded-full p-1 opacity-75 hover:cursor-pointer hover:bg-stone-400"
                            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                            onClick={() => setPasswordVisible(!passwordVisible)}
                        >
                            {passwordVisible ? <FaEyeSlash /> : <FaEye />}
                        </button>
                    </div>
                )}
                {submitResponse.length > 0 && (
                    <div role="alert" className="w-full">
                        <ul
                            className={`mb-1 flex w-full list-disc flex-col items-start text-sm ${responseIsError ? 'text-red-700' : 'text-green-800'}`}
                        >
                            {submitResponse.map((error, i) => {
                                return (
                                    <li key={i} className="mx-7">
                                        {error}
                                    </li>
                                );
                            })}
                            {linkInvalid && (
                                <li className="mx-7 text-black">
                                    <Link
                                        className="text-blue-700 underline hover:underline sm:no-underline"
                                        href={`/reset-password/request${sanitizedEmail ? '?email=' + encodeURIComponent(sanitizedEmail) : ''}`}
                                    >
                                        Request another email link
                                    </Link>
                                </li>
                            )}
                            {!responseIsError && (
                                <li className="mx-7 text-black">
                                    Click
                                    <Link
                                        className="mx-1 text-blue-700 underline hover:underline sm:no-underline"
                                        href={`/login${sanitizedEmail ? '?email=' + encodeURIComponent(sanitizedEmail) : ''}`}
                                    >
                                        here
                                    </Link>
                                    to sign in.
                                </li>
                            )}
                        </ul>
                    </div>
                )}
                {!completed && (
                    <button
                        type="submit"
                        className={`mx-4 mb-1 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-black ${formLoading ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                    >
                        <FaKey className="mr-4 ml-2 scale-160" />
                        Reset Password
                    </button>
                )}
            </form>
        </div>
    ) : (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Reset Password</h1>

            <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                Error: Invalid token. Try clicking the link in your inbox again, or send another email link if that does
                not work.
            </div>

            <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                <Link
                    href={`/reset-password/request${sanitizedEmail ? '?email=' + encodeURIComponent(sanitizedEmail) : ''}`}
                    className="mr-1 text-blue-700 underline hover:underline sm:no-underline"
                >
                    Click here
                </Link>
                to request another email link.
            </div>
        </div>
    );
};

export default Page;
