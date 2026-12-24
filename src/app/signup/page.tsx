'use client'

import { useSession, signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState, useCallback, useEffect } from 'react';
import { FaGithub, FaGoogle, FaEye, FaEyeSlash, FaUser } from 'react-icons/fa'
import { checkUsername, checkEmail, checkPassword } from '@/lib/credentialChecks'
import { fetchJson } from '@/lib/fetchJson'
import { safeSignIn } from '@/lib/safeSignIn'
import { getSignInRedirect, withSignInRedirect } from '@/lib/signInRedirect'
import Link from 'next/link'

// Reads the URL via useSearchParams, so it's wrapped in Suspense below
const SignupForm = () => {

    const { status } = useSession();
    const router = useRouter();

    // Page to return to after signing in, or the home page (see '/login')
    const redirect = getSignInRedirect(useSearchParams());

    // Redirect if user is signed in. Replaces this page, so the back button doesn't return to it.
    useEffect(() => {
        if (status === "authenticated") {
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
    const [signUpOutputColor, setSignUpOutputColor] = useState<"black" | "red" | "green">("black");
    const [usernameHighlighted, setUsernameHighlighted] = useState(false);
    const [emailHighlighted, setEmailHighlighted] = useState(false);
    const [passwordHighlighted, setPasswordHighlighted] = useState(false);
    // Email address of a new account whose verification email couldn't be sent, or ""
    const [unsentEmail, setUnsentEmail] = useState("");
    const [oauthError, setOauthError] = useState("");
    const [formLoading1, setFormLoading1] = useState(false);
    const [formLoading2, setFormLoading2] = useState(false);
    const [formLoading3, setFormLoading3] = useState(false);

    // Form submit handlers
    async function handleRegisterSubmit() {

        document.body.style.cursor = "wait";

        setFormLoading1(true);

        // Clears output fields
        setSignUpOutput([]);
        setSignUpOutputColor("black");
        setUnsentEmail("");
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
            document.body.style.cursor = "default";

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
        })

        // Displays error / success from above endpoint
        const data = result.data;
        if (!result.ok) {
            const errorMsg = data.error ?? "Something went wrong. Try again later.";
            setSignUpOutput([errorMsg]);
            setSignUpOutputColor("red");
            document.body.style.cursor = "default";
            setFormLoading1(false);
            return;
        }
        else {
            if (data.emailSent === false) {
                // Displayed with a link to request another email
                setUnsentEmail(data.email);
            }
            else {
                setSignUpOutput(["Account created — check your email to verify before signing in."]);
                setSignUpOutputColor("green");
            }
            setUsername("");
            setEmail("");
            setPassword("");
            document.body.style.cursor = "default";
            setFormLoading1(false);
            return;
        }
    }
    async function handleGoogleSubmit() {

        document.body.style.cursor = "wait";

        setFormLoading2(true);

        setOauthError("");
        const attempt = await safeSignIn(() => signIn('google'));
        if (!attempt.ok) setOauthError(attempt.error);

        document.body.style.cursor = "default";

        setFormLoading2(false);
        return;
    }
    async function handleGithubSubmit() {

        document.body.style.cursor = "wait";

        setFormLoading3(true);

        setOauthError("");
        const attempt = await safeSignIn(() => signIn('github'));
        if (!attempt.ok) setOauthError(attempt.error);

        document.body.style.cursor = "default";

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
        <div className="flex flex-col p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160">

            <h1 className="flex flex-row justify-center text-2xl font-semibold mb-2">
                Sign up for LoganLifts
            </h1>

            <button className={`flex flex-row items-center justify-center text-lg font-medium p-2 mx-4 my-2 rounded-md border-2 border-black text-black
                                ${formLoading2 ? "bg-[oklch(58.75%_0.1603_148.5)] hover:cursor-wait" : "bg-[oklch(64.75%_0.1603_148.5)] hover:bg-[oklch(58.75%_0.1603_148.5)] hover:cursor-pointer"}`}
                onClick={() => {
                    if (formLoading2) return;
                    handleGoogleSubmit();
                }}>
                <FaGoogle className="scale-160 ml-2 mr-4" />
                Continue with Google
            </button>

            <button className={`flex flex-row items-center justify-center text-lg font-medium p-2 mx-4 my-2 rounded-md border-2 border-black  text-white 
                                ${formLoading3 ? "bg-[oklch(0.5202_0.2585_295.66)] hover:cursor-wait" : "bg-[oklch(0.5502_0.2585_295.66)] hover:bg-[oklch(0.5202_0.2585_295.66)] hover:cursor-pointer"}`}
                onClick={() => {
                    if (formLoading3) return;
                    handleGithubSubmit();
                }}>
                <FaGithub className="scale-160 ml-2 mr-4" />
                Continue with GitHub
            </button>

            {oauthError !== "" && (
                <div className="flex flex-col items-center justify-center text-sm mx-4 text-red-700">
                    {oauthError}
                </div>
            )}

            <div className="flex flex-row items-center justify-evenly">
                <div className="grow border-t border-black" />
                <div className="w-fit mx-3 text-center">or</div>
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
                <label htmlFor="signup-username" className="mx-4 mt-2 font-medium">Username</label>
                <input
                    id="signup-username"
                    ref={usernameInputRef}
                    type="text"
                    autoComplete="nickname"
                    className={`
                        flex flex-row justify-center p-2 mx-4 mt-1 rounded-md border-2 
                        ${usernameHighlighted ? "border-red-600 text-red-700" : "border-black text-black"}
                    `}
                    placeholder="Username"
                    value={username}
                    onChange={
                        (e) => {
                            setUsername(e.target.value);
                            setUsernameHighlighted(false);
                            setUsernameErrors([]);
                            setSignUpOutput([]);
                            setSignUpOutputColor("black");
                        }
                    }
                />

                {usernameErrors.length > 0 && (
                    <ul className="w-full flex flex-col items-start text-sm text-red-700 list-disc mt-1">
                        {usernameErrors.map((error, i) => {
                            return <li key={i} className="mx-7">{error}</li>
                        })}
                    </ul>
                )}

                <label htmlFor="signup-email" className="mx-4 mt-2 font-medium">Email</label>
                <input
                    id="signup-email"
                    ref={emailInputRef}
                    type="email"
                    autoComplete="username" // Password managers save the email address as the username
                    className={`
                        flex flex-row justify-center p-2 mx-4 mt-1 rounded-md border-2 
                        ${emailHighlighted ? "border-red-600 text-red-700" : "border-black text-black"}
                    `}
                    placeholder="Email"
                    value={email}
                    onChange={
                        (e) => {
                            setEmail(e.target.value);
                            setEmailHighlighted(false);
                            setEmailErrors([]);
                            setSignUpOutput([]);
                            setSignUpOutputColor("black");
                        }
                    }
                />

                {emailErrors.length > 0 && (
                    <ul className="w-full flex flex-col items-start text-sm text-red-700 list-disc mt-1">
                        {emailErrors.map((error, i) => {
                            return <li key={i} className="mx-7">{error}</li>
                        })}
                    </ul>
                )}

                <label htmlFor="signup-password" className="mx-4 mt-2 font-medium">Password</label>
                <div className="flex flex-row relative mx-4 mt-1">
                    <input
                        id="signup-password"
                        autoComplete="new-password"
                        ref={passwordInputRef}
                        type={passwordVisible ? "text" : "password"}
                        className={`
                            w-full flex justify-center p-2 rounded-md border-2 
                            ${passwordHighlighted ? "border-red-600 text-red-700" : "border-black text-black"}
                        `}
                        placeholder="Password"
                        value={password}
                        onChange={
                            (e) => {
                                setPassword(e.target.value);
                                setPasswordHighlighted(false);
                                setPasswordErrors([]);
                                setSignUpOutput([]);
                                setSignUpOutputColor("black");
                            }
                        }
                    />
                    <button
                        type="button"
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 hover:cursor-pointer rounded-full p-1 scale-125 hover:bg-stone-400 opacity-75"
                        aria-label={passwordVisible ? "Hide password" : "Show password"}
                        // eslint-disable-next-line @typescript-eslint/no-unused-vars
                        onClick={(e) => setPasswordVisible(!passwordVisible)}
                    >
                        {passwordVisible ? <FaEyeSlash /> : <FaEye />}
                    </button>
                </div>

                {passwordErrors.length > 0 && (
                    <ul className="w-full flex flex-col items-start text-sm text-red-700 list-disc mt-1">
                        {passwordErrors.map((error, i) => {
                            return <li key={i} className="mx-7">{error}</li>
                        })}
                    </ul>
                )}

                <button
                    type="submit"
                    className={`flex flex-row items-center justify-center text-lg font-medium p-2 mx-4 mt-2 rounded-md border-2 border-black  text-black 
                        ${formLoading1 ? "bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait" : "bg-orange-500 hover:bg-[oklch(63.5%_0.213_47.604)] hover:cursor-pointer"}`}
                >
                    <FaUser className="scale-160 ml-2 mr-4" />
                    Create account
                </button>

                {signUpOutput.length > 0 && (
                    <ul className={`w-full flex flex-col items-start text-sm list-disc mt-1 ${signUpOutputColor === "red" ? "text-red-700" : signUpOutputColor === "green" ? "text-green-800" : "text-black"}`}>
                        {signUpOutput.map((error, i) => {
                            return <li key={i} className="mx-7">{error}</li>
                        })}
                    </ul>
                )}

                {unsentEmail !== "" && (
                    <div className="mx-4 mt-1 text-sm">
                        Your account was created, but the verification email couldn&apos;t be sent.
                        <Link
                            href={`/verify-email/request?email=${encodeURIComponent(unsentEmail)}`}
                            className="ml-1 text-blue-700 underline sm:no-underline hover:underline"
                        >
                            Request another email
                        </Link>
                    </div>
                )}

                <div className="flex flex-row items-center justify-evenly mt-2">
                    <div className="grow border-t border-black" />
                    <div className="w-fit mx-3 text-center">or</div>
                    <div className="grow border-t border-black" />
                </div>

                <Link
                    href={withSignInRedirect('/login', redirect)}
                    className="flex flex-row text-blue-700 underline sm:no-underline hover:underline justify-center mb-3">Already have an account?
                </Link>

            </form>
        </div>
    );
}

const Page = () => {
    return (
        <Suspense fallback={
            <div className="flex flex-col p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160">
                <h1 className="flex flex-row justify-center text-2xl font-semibold mb-2">
                    Sign up for LoganLifts
                </h1>
                <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                    Loading...
                </div>
            </div>
        }>
            <SignupForm />
        </Suspense>
    );
}

export default Page;