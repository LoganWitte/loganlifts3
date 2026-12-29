'use client';

import { useSession, signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useId, useState, useCallback, useEffect } from 'react';
import { FaGithub, FaGoogle, FaEye, FaEyeSlash, FaUser } from 'react-icons/fa';
import { VERIFICATION_LINK_EXPIRY_HOURS } from '@/lib/constants';
import { checkUsername, checkEmail, checkPassword } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { safeSignIn } from '@/lib/safeSignIn';
import { getSignInRedirect, withSignInRedirect } from '@/lib/signInRedirect';
import Link from 'next/link';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';

// Reads the URL via useSearchParams, so it's wrapped in Suspense below
const SignupForm = () => {
    const errorId = useId();
    const { status } = useSession();
    const router = useRouter();

    // Page to return to after signing in, or the home page (see '/login')
    const redirect = getSignInRedirect(useSearchParams());

    // Redirect if user is signed in. Replaces this page, so the back button doesn't return to it.
    useEffect(() => {
        if (status === 'authenticated') {
            router.replace(redirect);
        }
    }, [router, status, redirect]);

    // Form inputs
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordVisible, setPasswordVisible] = useState(false);

    // Form outputs
    const [usernameErrors, setUsernameErrors] = useState<string[]>([]);
    const [emailErrors, setEmailErrors] = useState<string[]>([]);
    const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
    const [signUpOutput, setSignUpOutput] = useState<string[]>([]);
    const [signUpOutputColor, setSignUpOutputColor] = useState<'black' | 'red' | 'green'>('black');
    const [usernameHighlighted, setUsernameHighlighted] = useState(false);
    const [emailHighlighted, setEmailHighlighted] = useState(false);
    const [passwordHighlighted, setPasswordHighlighted] = useState(false);
    // Email address of a new account whose verification email couldn't be sent, or ""
    const [unsentEmail, setUnsentEmail] = useState('');
    const [oauthError, setOauthError] = useState('');
    const [formLoading1, setFormLoading1] = useState(false);
    const [formLoading2, setFormLoading2] = useState(false);
    const [formLoading3, setFormLoading3] = useState(false);

    // Form submit handlers
    async function handleRegisterSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading1(true);

        // Clears output fields
        setSignUpOutput([]);
        setSignUpOutputColor('black');
        setUnsentEmail('');
        setUsernameHighlighted(false);
        setUsernameErrors([]);
        setEmailHighlighted(false);
        setEmailErrors([]);
        setPasswordHighlighted(false);
        setPasswordErrors([]);

        // Checks validity of input fields
        const usernameCheck = checkUsername(username);
        const emailCheck = checkEmail(email);
        const passwordCheck = checkPassword(password);

        // Highlights invalid input fields & displays their errors
        if (!usernameCheck.status) {
            setUsernameErrors(usernameCheck.errors);
            setUsernameHighlighted(true);
        }
        if (!emailCheck.status) {
            setEmailErrors(emailCheck.errors);
            setEmailHighlighted(true);
        }
        if (!passwordCheck.status) {
            setPasswordErrors(passwordCheck.errors);
            setPasswordHighlighted(true);
        }

        // Returns before hitting API if any inputs are invalid
        if (!usernameCheck.status || !emailCheck.status || !passwordCheck.status) {
            document.body.style.cursor = 'default';

            setFormLoading1(false);
            return;
        }

        // Signs up using '/api/account/create' endpoint
        const result = await fetchJson('/api/account/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: username,
                email: email,
                password: password,
            }),
        });

        // Displays error / success from above endpoint
        const data = result.data;
        if (!result.ok) {
            const errorMsg = data.error ?? 'Something went wrong. Try again later.';
            setSignUpOutput([errorMsg]);
            setSignUpOutputColor('red');
            document.body.style.cursor = 'default';
            setFormLoading1(false);
            return;
        } else {
            if (data.emailSent === false) {
                // Displayed with a link to request another email
                setUnsentEmail(data.email);
            } else {
                setSignUpOutput([
                    `Account created. Check your email for a link to verify it within ${VERIFICATION_LINK_EXPIRY_HOURS} hours, or the account will expire.`,
                ]);
                setSignUpOutputColor('green');
            }
            setUsername('');
            setEmail('');
            setPassword('');
            document.body.style.cursor = 'default';
            setFormLoading1(false);
            return;
        }
    }
    async function handleGoogleSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading2(true);

        setOauthError('');
        const attempt = await safeSignIn(() => signIn('google'));
        if (!attempt.ok) setOauthError(attempt.error);

        document.body.style.cursor = 'default';

        setFormLoading2(false);
        return;
    }
    async function handleGithubSubmit() {
        document.body.style.cursor = 'wait';

        setFormLoading3(true);

        setOauthError('');
        const attempt = await safeSignIn(() => signIn('github'));
        if (!attempt.ok) setOauthError(attempt.error);

        document.body.style.cursor = 'default';

        setFormLoading3(false);
        return;
    }

    // Updates state variables when user navigates back to this page and the input fields are pre-filled
    // with their previous values (e.g. after a failed login attempt)
    const usernameInputRef = useCallback((node: HTMLInputElement | null) => {
        if (node !== null && node.value !== username) {
            setUsername(node.value);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const emailInputRef = useCallback((node: HTMLInputElement | null) => {
        if (node !== null && node.value !== email) {
            setEmail(node.value);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const passwordInputRef = useCallback((node: HTMLInputElement | null) => {
        if (node !== null && node.value !== password) {
            setPassword(node.value);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Sign up for LoganLifts</h1>

            <button
                className={`mx-4 my-2 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-black ${formLoading2 ? 'bg-[oklch(58.75%_0.1603_148.5)] hover:cursor-wait' : 'bg-[oklch(64.75%_0.1603_148.5)] hover:cursor-pointer hover:bg-[oklch(58.75%_0.1603_148.5)]'}`}
                onClick={() => {
                    if (formLoading2) return;
                    handleGoogleSubmit();
                }}
            >
                <FaGoogle className="mr-4 ml-2 scale-160" />
                Continue with Google
            </button>

            <button
                className={`mx-4 my-2 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-white ${formLoading3 ? 'bg-[oklch(0.5202_0.2585_295.66)] hover:cursor-wait' : 'bg-[oklch(0.5502_0.2585_295.66)] hover:cursor-pointer hover:bg-[oklch(0.5202_0.2585_295.66)]'}`}
                onClick={() => {
                    if (formLoading3) return;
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
                noValidate // Fields are checked by the submit handler, which displays its own errors
                onSubmit={(e) => {
                    e.preventDefault();
                    if (formLoading1) return;
                    handleRegisterSubmit();
                }}
            >
                <label htmlFor="signup-username" className="mx-4 mt-2 font-medium">
                    Username
                </label>
                <input
                    {...getErrorProps(`${errorId}-username`, usernameErrors)}
                    id="signup-username"
                    ref={usernameInputRef}
                    type="text"
                    autoComplete="nickname"
                    className={`mx-4 mt-1 flex flex-row justify-center rounded-md border-2 p-2 ${usernameHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                    placeholder="Username"
                    value={username}
                    onChange={(e) => {
                        setUsername(e.target.value);
                        setUsernameHighlighted(false);
                        setUsernameErrors([]);
                        setSignUpOutput([]);
                        setSignUpOutputColor('black');
                    }}
                />

                <FieldErrors id={`${errorId}-username`} errors={usernameErrors} />

                <label htmlFor="signup-email" className="mx-4 mt-2 font-medium">
                    Email
                </label>
                <input
                    {...getErrorProps(`${errorId}-email`, emailErrors)}
                    id="signup-email"
                    ref={emailInputRef}
                    type="email"
                    autoComplete="username" // Password managers save the email address as the username
                    className={`mx-4 mt-1 flex flex-row justify-center rounded-md border-2 p-2 ${emailHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                    placeholder="Email"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailHighlighted(false);
                        setEmailErrors([]);
                        setSignUpOutput([]);
                        setSignUpOutputColor('black');
                    }}
                />

                <FieldErrors id={`${errorId}-email`} errors={emailErrors} />

                <label htmlFor="signup-password" className="mx-4 mt-2 font-medium">
                    Password
                </label>
                <div className="relative mx-4 mt-1 flex flex-row">
                    <input
                        {...getErrorProps(`${errorId}-password`, passwordErrors)}
                        id="signup-password"
                        autoComplete="new-password"
                        ref={passwordInputRef}
                        type={passwordVisible ? 'text' : 'password'}
                        className={`flex w-full justify-center rounded-md border-2 p-2 ${passwordHighlighted ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                        placeholder="Password"
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            setPasswordHighlighted(false);
                            setPasswordErrors([]);
                            setSignUpOutput([]);
                            setSignUpOutputColor('black');
                        }}
                    />
                    <button
                        type="button"
                        className="absolute top-1/2 right-2 -translate-y-1/2 scale-125 transform rounded-full p-1 opacity-75 hover:cursor-pointer hover:bg-stone-400"
                        aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                        // eslint-disable-next-line @typescript-eslint/no-unused-vars
                        onClick={(e) => setPasswordVisible(!passwordVisible)}
                    >
                        {passwordVisible ? <FaEyeSlash /> : <FaEye />}
                    </button>
                </div>

                <FieldErrors id={`${errorId}-password`} errors={passwordErrors} />

                <button
                    type="submit"
                    className={`mx-4 mt-2 flex flex-row items-center justify-center rounded-md border-2 border-black p-2 text-lg font-medium text-black ${formLoading1 ? 'bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait' : 'bg-orange-500 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'}`}
                >
                    <FaUser className="mr-4 ml-2 scale-160" />
                    Create account
                </button>

                {signUpOutput.length > 0 && (
                    <div role="alert" className="w-full">
                        <ul
                            className={`mt-1 flex w-full list-disc flex-col items-start text-sm ${signUpOutputColor === 'red' ? 'text-red-700' : signUpOutputColor === 'green' ? 'text-green-800' : 'text-black'}`}
                        >
                            {signUpOutput.map((error, i) => {
                                return (
                                    <li key={i} className="mx-7">
                                        {error}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                )}

                {unsentEmail !== '' && (
                    <div className="mx-4 mt-1 text-sm">
                        Your account was created, but the verification email couldn&apos;t be sent.
                        <Link
                            href={`/verify-email/request?email=${encodeURIComponent(unsentEmail)}`}
                            className="ml-1 text-blue-700 underline hover:underline sm:no-underline"
                        >
                            Request another email
                        </Link>
                    </div>
                )}

                <div className="mt-2 flex flex-row items-center justify-evenly">
                    <div className="grow border-t border-black" />
                    <div className="mx-3 w-fit text-center">or</div>
                    <div className="grow border-t border-black" />
                </div>

                <Link
                    href={withSignInRedirect('/login', redirect)}
                    className="mb-3 flex flex-row justify-center text-blue-700 underline hover:underline sm:no-underline"
                >
                    Already have an account?
                </Link>
            </form>
        </div>
    );
};

const Page = () => {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Sign up for LoganLifts</h1>
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                </div>
            }
        >
            <SignupForm />
        </Suspense>
    );
};

export default Page;
