'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { FaEnvelope } from 'react-icons/fa';
import { VERIFICATION_LINK_EXPIRY_HOURS } from '@/lib/constants';
import { checkEmail } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { useSearchParams } from 'next/navigation';

const Page = () => {
    // Pulls data from searchParams
    const searchParams = useSearchParams();
    const paramEmail = searchParams.get('email');

    // Form inputs
    const [email, setEmail] = useState(
        paramEmail !== null && paramEmail.length > 0 && checkEmail(paramEmail).status ? paramEmail : '',
    );

    // Form outputs
    const [submitResponse, setSubmitResponse] = useState('');
    const [emailHighlighted, setEmailHighlighted] = useState(false);
    const [responseIsError, setResponseIsError] = useState(false);
    const [formLoading, setFormLoading] = useState(false);

    // Handles form submission
    async function handleSubmit() {
        // Loading startup
        document.body.style.cursor = 'wait';
        setFormLoading(true);

        // Clears output fields
        setSubmitResponse('');
        setEmailHighlighted(false);

        // Checks validity of 'email' field
        const emailPresent = email.length > 0;
        const emailValid = emailPresent ? checkEmail(email).status : false;

        // Populates 'submitResponse' with errors from 'email' field
        if (!emailPresent) {
            setSubmitResponse('Missing email address.');
            setEmailHighlighted(true);
            setResponseIsError(true);
            document.body.style.cursor = 'default';

            setFormLoading(false);
            return;
        } else if (!emailValid) {
            setSubmitResponse('Invalid email address.');
            setEmailHighlighted(true);
            setResponseIsError(true);
            document.body.style.cursor = 'default';

            setFormLoading(false);
            return;
        }

        // Signs in using '/verify-email/request/route.ts'
        // This route always returns "ok" if it is able to respond
        const result = await fetchJson('/api/verify-email/request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: email,
            }),
        });

        // Sets response depending on whether server is able to respond
        if (result.ok) {
            setSubmitResponse('Success! If an account exists with this email address, a link will be sent shortly.');
            setEmail('');
            setResponseIsError(false);
        } else {
            setSubmitResponse('Error: ' + (result.data.error ?? 'Something went wrong. Try again later.'));
            setResponseIsError(true);
        }

        // Loading finish
        document.body.style.cursor = 'default';

        setFormLoading(false);
        return;
    }

    // Updates form inputs when user navigates back to this page and the input fields are pre-filled
    // with their previous values (e.g. after a failed login attempt)
    const emailInputRef = useCallback((node: HTMLInputElement | null) => {
        if (node !== null && node.value !== email) {
            setEmail(node.value);
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Verify Email</h1>
            <div className="mx-4 mb-2 flex flex-row justify-center text-lg">
                Enter your email address below and we&apos;ll send you a link to verify your email.
            </div>
            <div className="mx-4 mb-2 text-center text-sm text-stone-600">
                New accounts expire if they aren&apos;t verified within {VERIFICATION_LINK_EXPIRY_HOURS} hours. If yours
                has,{' '}
                <Link href="/signup" className="text-blue-700 underline">
                    sign up again
                </Link>
                .
            </div>
            <form
                className="flex flex-col"
                noValidate // The field is checked by the submit handler, which displays its own errors
                onSubmit={(e) => {
                    e.preventDefault();
                    if (formLoading) return;
                    handleSubmit();
                }}
            >
                <input
                    ref={emailInputRef}
                    type="email"
                    aria-label="Email"
                    autoComplete="email"
                    aria-invalid={emailHighlighted}
                    className={`mx-4 mt-2 flex flex-row justify-center rounded-md border-2 p-2 ${emailHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'}`}
                    placeholder="Email"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailHighlighted(false);
                        setSubmitResponse('');
                    }}
                />

                <button
                    type="submit"
                    className={`mx-4 mt-2 flex flex-row items-center justify-center p-2 text-lg font-medium ${submitResponse ? 'mb-1' : 'mb-3'} rounded-md border-2 border-black text-black ${formLoading ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                >
                    <FaEnvelope className="mr-4 ml-2 scale-160" />
                    Send email verification link
                </button>

                {submitResponse && (
                    <div
                        role="alert"
                        className={`mx-4 mt-1 mb-3 flex flex-col items-center justify-center text-center text-sm ${responseIsError ? 'text-red-700' : 'text-green-800'}`}
                    >
                        {submitResponse}
                    </div>
                )}
            </form>
        </div>
    );
};

export default Page;
