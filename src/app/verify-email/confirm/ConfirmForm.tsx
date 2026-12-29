'use client';

import { useSearchParams } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
    MIN_USERNAME_LENGTH,
    MAX_USERNAME_LENGTH,
    MIN_EMAIL_LENGTH,
    MAX_EMAIL_LENGTH,
    VERIFICATION_LINK_EXPIRY_HOURS,
} from '@/lib/constants';
import { checkUsername, checkEmail } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';

const Page = () => {
    // Form outputs
    const [submitResponse, setSubmitResponse] = useState<string[]>([]);
    const [responseIsError, setResponseIsError] = useState(false);

    const searchParams = useSearchParams();

    // Pulls data from searchParams
    const name = searchParams.get('name');
    const email = searchParams.get('email');
    const paramToken: string | null = searchParams.get('token');
    const token = paramToken !== null && paramToken.length > 0 ? paramToken : null;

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

    // The token only works once, so it must only be submitted once (React runs effects twice in development)
    const submittedToken = useRef<string | null>(null);

    // Results stay on the page, as they contain links the user needs to continue
    useEffect(() => {
        if (token !== null && submittedToken.current === token) return;
        submittedToken.current = token;

        // Handles form submission
        async function submit() {
            // Clears submit response
            setSubmitResponse([]);

            if (token === null) {
                setSubmitResponse([
                    'Error: Invalid token. Try clicking the link in your inbox again, or send another email link if that does not work.',
                ]);
                setResponseIsError(true);
                return;
            }

            // Signs in using 'api\verify-email\confirm\route.ts'
            const result = await fetchJson('/api/verify-email/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    token: token,
                }),
            });

            // Populates 'submitResponse' with either server error or success message
            const data = result.data;
            if (!result.ok) {
                setSubmitResponse([data.error ?? 'Something went wrong. Try again later.']);
                setResponseIsError(true);
                return;
            }

            // Sets success message
            setSubmitResponse(['Success! Email has been verified. Sign in to continue.']);
            setResponseIsError(false);
            return;
        }
        submit();
    }, [token]);

    return (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Verify Email</h1>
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
            {submitResponse.length > 0 ? (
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
                        {responseIsError && (
                            <li className="mx-7 text-black">
                                Already verified?{' '}
                                <Link
                                    className="text-blue-700 underline hover:underline sm:no-underline"
                                    href={`/login${sanitizedEmail ? '?email=' + encodeURIComponent(sanitizedEmail) : ''}`}
                                >
                                    Sign in
                                </Link>
                                . Otherwise,{' '}
                                <Link
                                    className="text-blue-700 underline hover:underline sm:no-underline"
                                    href={`/verify-email/request${sanitizedEmail ? '?email=' + encodeURIComponent(sanitizedEmail) : ''}`}
                                >
                                    request another email link
                                </Link>
                                . If you signed up over {VERIFICATION_LINK_EXPIRY_HOURS} hours ago, your account has
                                expired, so{' '}
                                <Link
                                    className="text-blue-700 underline hover:underline sm:no-underline"
                                    href="/signup"
                                >
                                    sign up again
                                </Link>
                                .
                            </li>
                        )}
                    </ul>
                </div>
            ) : (
                <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
            )}
        </div>
    );
};

export default Page;
