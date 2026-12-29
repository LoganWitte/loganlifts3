'use client';

import { useSession, signIn } from 'next-auth/react';
import Link from 'next/link';
import { useState, useCallback, useEffect } from 'react';
import { FaEnvelope, FaGithub, FaGoogle, FaEye, FaEyeSlash, FaKey } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import { TOO_MANY_PASSWORDS_ERROR, VERIFICATION_LINK_EXPIRY_HOURS } from '@/lib/constants';
import { checkEmail } from '@/lib/credentialChecks';
import { loginWithMagicLink } from '@/lib/loginWithMagicLink';
import { safeSignIn } from '@/lib/safeSignIn';
import { getSignInError } from '@/lib/signInErrors';
import { getSignInRedirect, withSignInRedirect } from '@/lib/signInRedirect';
import { useIsStandalone } from '@/lib/useIsStandalone';
import { useSearchParams } from 'next/navigation';

const Page = () => {
    const searchParams = useSearchParams();
    const { status } = useSession();
    const router = useRouter();
    // Installed apps on Apple devices have their own sign-in, so email links (which open in the browser) don't reach them.
    // Other browsers share theirs with the app. 'navigator' is only read in the browser, as 'isStandalone' is false on the server.
    const isStandalone = useIsStandalone();
    const hasSeparateSignIn = isStandalone && navigator.vendor.startsWith('Apple');

    // Page to return to after signing in, or the home page.
    // Google, GitHub & email links return to this page first, keeping its URL, so they're also redirected here.
    const redirect = getSignInRedirect(searchParams);

    // Redirect if user is signed in. Replaces this page, so the back button doesn't return to it.
    useEffect(() => {
        if (status === 'authenticated') {
            router.replace(redirect);
        }
    }, [router, status, redirect]);

    // Error from a failed sign-in which returned to this page (e.g. an expired email link).
    // It's then removed from the URL, as 'signIn' would otherwise mistake it for an error from the next attempt.
    const [signInError, setSignInError] = useState(getSignInError(searchParams));
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (!params.has('error')) return;
        params.delete('error');
        params.delete('code');
        const query = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
    }, []);

    // Form inputs
    const paramEmail = searchParams.get('email');
    const [credentialsEmail, setCredentialsEmail] = useState(
        paramEmail !== null && paramEmail.length > 0 ? paramEmail : '',
    );
    const [password, setPassword] = useState('');
    const [linkEmail, setLinkEmail] = useState('');
    const [passwordVisible, setPasswordVisible] = useState(false);

    // Form outputs
    const [credentialsErrors, setCredentialsErrors] = useState('');
    const [linkOutput, setLinkOutput] = useState('');
    const [linkOutputColor, setLinkOutputColor] = useState<'black' | 'red' | 'green'>('black');
    const [credentialsEmailHighlighted, setCredentialsEmailHighlighted] = useState(false);
    const [passwordHighlighted, setPasswordHighlighted] = useState(false);
    const [linkEmailHighlighted, setLinkEmailHighlighted] = useState(false);
    const [oauthError, setOauthError] = useState('');
    const [formLoading1, setFormLoading1] = useState(false);
    const [formLoading2, setFormLoading2] = useState(false);
    const [formLoading3, setFormLoading3] = useState(false);
    const [formLoading4, setFormLoading4] = useState(false);

    // Form submit handlers
    async function handleCredentialsSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading1(true);

        // Clears output fields
        setSignInError('');
        setCredentialsErrors('');
        setCredentialsEmailHighlighted(false);
        setPasswordHighlighted(false);

        // Checks validity of input fields
        const emailPresent = credentialsEmail.length > 0;
        const emailValid = emailPresent ? checkEmail(credentialsEmail).status : false;
        const passwordPresent = password.length > 0;

        // Populates 'credentialErrors' with errors from email and password fields
        let credentialErrors: string = '';
        if (passwordPresent) {
            if (!emailPresent) {
                credentialErrors = 'Missing email.';
                setCredentialsEmailHighlighted(true);
            } else if (!emailValid) {
                credentialErrors = 'Invalid email.';
                setCredentialsEmailHighlighted(true);
            }
        } else {
            credentialErrors = !emailPresent
                ? 'Missing email and password.'
                : !emailValid
                  ? 'Invalid email and missing password.'
                  : 'Missing password.';
            setPasswordHighlighted(true);
            if (!emailPresent || !emailValid) {
                setCredentialsEmailHighlighted(true);
            }
        }

        // Populates output with new errors if necessary
        if (credentialErrors !== '') {
            setCredentialsErrors(credentialErrors);
            document.body.style.cursor = 'default';

            setFormLoading1(false);
            return;
        }

        // Signs in using credentials 'signIn' function
        const attempt = await safeSignIn(() =>
            signIn('credentials', {
                email: credentialsEmail,
                password: password,
                redirect: false,
            }),
        );

        // Displays error if the server couldn't be reached
        if (!attempt.ok) {
            setCredentialsErrors(attempt.error);
            document.body.style.cursor = 'default';
            setFormLoading1(false);
            return;
        }
        const result = attempt.result;

        // Populates output with new errors if necessary
        if (result?.error) {
            if (result.code === 'email_not_verified') {
                setCredentialsErrors('Email is not verified.');
            } else if (result.code === 'account_expired') {
                setCredentialsErrors(
                    `This account expired, as its email wasn't verified within ${VERIFICATION_LINK_EXPIRY_HOURS} hours. Sign up again to use it.`,
                );
            } else if (result.code === 'too_many_passwords') {
                setCredentialsErrors(
                    `${TOO_MANY_PASSWORDS_ERROR} You can also sign in another way, or reset your password.`,
                );
            } else {
                setCredentialsErrors('Invalid email or password.');
            }
        }
        document.body.style.cursor = 'default';

        setFormLoading1(false);
        return;
    }
    async function handleEmailLinkSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading2(true);

        // Clears output fields
        setSignInError('');
        setLinkOutput('');
        setLinkOutputColor('black');
        setLinkEmailHighlighted(false);

        // Checks validity of input field
        const emailPresent = linkEmail.length > 0;
        const emailValid = emailPresent ? checkEmail(linkEmail).status : false;

        // Populates output with error from email field if necessary
        if (!emailPresent) {
            setLinkOutput('Missing email.');
            setLinkOutputColor('red');
            setLinkEmailHighlighted(true);
            document.body.style.cursor = 'default';

            setFormLoading2(false);
            return;
        } else if (!emailValid) {
            setLinkOutput('Invalid email.');
            setLinkOutputColor('red');
            setLinkEmailHighlighted(true);
            document.body.style.cursor = 'default';

            setFormLoading2(false);
            return;
        }

        // Signs in using 'loginWithMagicLink' function and populates output with new errors if necessary
        const result = await loginWithMagicLink(linkEmail);
        if (result.success) {
            setLinkOutput('Success: check your email for the sign-in link.');
            setLinkOutputColor('green');
        } else {
            setLinkOutput(result.error);
            setLinkOutputColor('red');
        }
        document.body.style.cursor = 'default';

        setFormLoading2(false);
        return;
    }
    async function handleGoogleSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading3(true);

        setSignInError('');
        setOauthError('');
        const attempt = await safeSignIn(() => signIn('google'));
        if (!attempt.ok) setOauthError(attempt.error);

        document.body.style.cursor = 'default';

        setFormLoading3(false);
        return;
    }
    async function handleGithubSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading4(true);

        setSignInError('');
        setOauthError('');
        const attempt = await safeSignIn(() => signIn('github'));
        if (!attempt.ok) setOauthError(attempt.error);

        document.body.style.cursor = 'default';

        setFormLoading4(false);
        return;
    }

    // Updates form inputs when user navigates back to this page and the input fields are pre-filled
    // with their previous values (e.g. after a failed login attempt)
    const credentialEmailInputRef = useCallback(
        (node: HTMLInputElement | null) => {
            if (node !== null && node.value !== credentialsEmail) {
                setCredentialsEmail(node.value);
            }
        },
        [credentialsEmail],
    );
    const credentialPasswordInputRef = useCallback(
        (node: HTMLInputElement | null) => {
            if (node !== null && node.value !== password) {
                setPassword(node.value);
            }
        },
        [password],
    );
    const emailLinkInputRef = useCallback(
        (node: HTMLInputElement | null) => {
            if (node !== null && node.value !== linkEmail) {
                setLinkEmail(node.value);
            }
        },
        [linkEmail],
    );

    return (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Sign in to LoganLifts</h1>

            {/* 'w-0 min-w-full' fills the page's width without widening it */}
            {signInError !== '' && (
                <div role="alert" className="mb-1 w-0 min-w-full px-4 text-center text-red-700">
                    {signInError}
                </div>
            )}

            <button
                className={`mx-4 my-2 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-black ${formLoading3 ? 'bg-[oklch(58.75%_0.1603_148.5)] hover:cursor-wait' : 'bg-[oklch(64.75%_0.1603_148.5)] hover:cursor-pointer hover:bg-[oklch(58.75%_0.1603_148.5)]'}`}
                onClick={() => {
                    if (formLoading3) return;
                    handleGoogleSubmit();
                }}
            >
                <FaGoogle className="mr-4 ml-2 scale-160" />
                Continue with Google
            </button>

            <button
                className={`mx-4 my-2 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-white ${formLoading4 ? 'bg-[oklch(0.5202_0.2585_295.66)] hover:cursor-wait' : 'bg-[oklch(0.5502_0.2585_295.66)] hover:cursor-pointer hover:bg-[oklch(0.5202_0.2585_295.66)]'}`}
                onClick={() => {
                    if (formLoading4) return;
                    handleGithubSubmit();
                }}
            >
                <FaGithub className="mr-4 ml-2 scale-160" />
                Continue with GitHub
            </button>

            {oauthError !== '' && (
                <div role="alert" className="mx-4 flex flex-col items-center justify-center text-sm text-red-700">
                    {oauthError}
                </div>
            )}

            <div className="flex flex-row items-center justify-evenly">
                <div className="grow border-t border-black" />
                <div className="mx-3 w-fit text-center">or</div>
                <div className="grow border-t border-black" />
            </div>

            <form
                className="flex flex-col"
                noValidate // Fields are checked by the submit handlers, which display their own errors
                onSubmit={(e) => {
                    e.preventDefault();
                    if (formLoading1) return;
                    handleCredentialsSubmit();
                }}
            >
                <label htmlFor="login-email" className="mx-4 mt-2 font-medium">
                    Email
                </label>
                <input
                    id="login-email"
                    ref={credentialEmailInputRef}
                    type="email"
                    autoComplete="username" // Password managers save the email address as the username
                    aria-invalid={credentialsEmailHighlighted}
                    className={`mx-4 mt-1 flex flex-row justify-center rounded-md border-2 p-2 ${credentialsEmailHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'}`}
                    placeholder="Email"
                    value={credentialsEmail}
                    onChange={(e) => {
                        setCredentialsEmail(e.target.value);
                        setCredentialsEmailHighlighted(false);
                        setCredentialsErrors('');
                    }}
                />

                <label htmlFor="login-password" className="mx-4 mt-2 font-medium">
                    Password
                </label>
                <div className="relative mx-4 mt-1 mb-2 flex flex-row">
                    <input
                        id="login-password"
                        autoComplete="current-password"
                        ref={credentialPasswordInputRef}
                        type={passwordVisible ? 'text' : 'password'}
                        aria-invalid={passwordHighlighted}
                        className={`flex w-full justify-center rounded-md border-2 p-2 ${passwordHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'}`}
                        placeholder="Password"
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            setPasswordHighlighted(false);
                            setCredentialsErrors('');
                        }}
                    />
                    <button
                        type="button"
                        title="Toggle password visibility"
                        aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2 -translate-y-1/2 scale-125 transform rounded-full p-1 opacity-75 hover:cursor-pointer hover:bg-stone-400"
                        onClick={() => setPasswordVisible(!passwordVisible)}
                    >
                        {passwordVisible ? <FaEyeSlash /> : <FaEye />}
                    </button>
                </div>

                <button
                    type="submit"
                    className={`mx-4 mb-1 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-black ${formLoading1 ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                >
                    <FaKey className="mr-3 scale-160" />
                    Sign in with credentials
                </button>

                {credentialsErrors !== '' && credentialsErrors !== 'Email is not verified.' && (
                    <div
                        role="alert"
                        className="flex flex-col items-center justify-center text-center text-sm text-red-700"
                    >
                        {credentialsErrors}
                    </div>
                )}

                {credentialsErrors === 'Email is not verified.' && (
                    <div className="flex flex-col items-center justify-center text-sm">
                        <div role="alert" className="text-red-700">
                            {credentialsErrors}
                        </div>
                        <Link
                            href={`/verify-email/request${credentialsEmail ? '?email=' + encodeURIComponent(credentialsEmail) : linkEmail ? '?email=' + encodeURIComponent(linkEmail) : ''}`}
                            className="text-blue-700 underline hover:underline sm:no-underline"
                        >
                            Click here to verify email.
                        </Link>
                    </div>
                )}
            </form>

            <div className="mx-4 flex flex-row justify-center">
                <Link
                    href={`/reset-password/request${credentialsEmail ? '?email=' + encodeURIComponent(credentialsEmail) : linkEmail ? '?email=' + encodeURIComponent(linkEmail) : ''}`}
                    className="text-blue-700 underline hover:underline sm:no-underline"
                >
                    Forgot password?
                </Link>
            </div>

            <div className="flex flex-row items-center justify-evenly">
                <div className="grow border-t border-black" />
                <div className="mx-3 w-fit text-center">or</div>
                <div className="grow border-t border-black" />
            </div>

            <form
                className="flex flex-col"
                noValidate // Fields are checked by the submit handlers, which display their own errors
                onSubmit={(e) => {
                    e.preventDefault();
                    if (formLoading2) return;
                    handleEmailLinkSubmit();
                }}
            >
                <label htmlFor="login-link-email" className="mx-4 mt-2 font-medium">
                    Email
                </label>
                <input
                    id="login-link-email"
                    type="email"
                    autoComplete="email"
                    aria-invalid={linkEmailHighlighted}
                    className={`mx-4 mt-1 flex flex-row items-center justify-center rounded-md border-2 p-2 ${linkEmailHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'}`}
                    placeholder="Email"
                    value={linkEmail}
                    onChange={(e) => {
                        setLinkEmail(e.target.value);
                        setLinkOutput('');
                        setLinkOutputColor('black');
                        setLinkEmailHighlighted(false);
                    }}
                    ref={emailLinkInputRef}
                />

                <button
                    type="submit"
                    className={`mx-4 mt-2 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-black ${formLoading2 ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                >
                    <FaEnvelope className="mr-3 scale-160" />
                    Sign in with email link
                </button>

                {hasSeparateSignIn && (
                    <div className="mx-4 mt-1 text-center text-sm">
                        Email links open in your browser, so they won&apos;t sign you in to this app. Use another option
                        instead.
                    </div>
                )}

                {linkOutput !== '' && (
                    <div
                        role="alert"
                        className={`mt-1 flex flex-col items-center justify-center text-sm ${linkOutputColor === 'red' ? 'text-red-700' : linkOutputColor === 'green' ? 'text-green-800' : 'text-black'}`}
                    >
                        {linkOutput}
                    </div>
                )}

                <div className="mt-2 flex flex-row items-center justify-evenly">
                    <div className="grow border-t border-black" />
                    <div className="mx-3 w-fit text-center">or</div>
                    <div className="grow border-t border-black" />
                </div>

                <Link
                    href={withSignInRedirect('/signup', redirect)}
                    className="mb-3 flex flex-row justify-center text-blue-700 underline hover:underline sm:no-underline"
                >
                    Need to create an account?
                </Link>
            </form>
        </div>
    );
};

export default Page;
