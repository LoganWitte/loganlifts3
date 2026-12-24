'use client'

import { usePathname, useSearchParams } from "next/navigation";
import { useState, useCallback, useEffect } from 'react';
import { FaKey, FaEye, FaEyeSlash } from 'react-icons/fa'
import { checkPassword } from "@/lib/credentialChecks";
import { fetchJson } from "@/lib/fetchJson";
import Link from 'next/link';
import { MIN_USERNAME_LENGTH, MAX_USERNAME_LENGTH, MIN_EMAIL_LENGTH, MAX_EMAIL_LENGTH } from "@/lib/constants";
import { checkUsername, checkEmail } from "@/lib/credentialChecks";
import { useRouter } from 'next/navigation';

interface ConfirmFormProps {
    tokenFromLocalStorage: string | undefined;
}

const Page = ({ tokenFromLocalStorage: tokenFromLocalStorage }: ConfirmFormProps) => {

    const searchParams = useSearchParams();

    // Pulls data from searchParams
    const name: string | null = searchParams.get('name');
    const email = searchParams.get('email');
    const tokenFromParam = searchParams.get('token');
    const [resetToken, setResetToken] = useState<string | undefined>((tokenFromParam !== null && tokenFromParam.length > 0) ? tokenFromParam : tokenFromLocalStorage);

    // Used to remove token from URL bar
    const pathname = usePathname();
    const router = useRouter();

    // Removes token from URL bar (if present) and saves it to localStorage
    // Prevents user from accidentally revealing their token and compromising thier password
    useEffect(() => {

        if (tokenFromParam !== null && tokenFromParam.length > 0) {

            const params = new URLSearchParams(searchParams.toString());
            params.delete('token');
            const query = params.toString();
            const newUrl = query ? `${pathname}?${query}` : pathname;
            router.push(newUrl);

            localStorage.setItem("resetToken", tokenFromParam);
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setResetToken(tokenFromParam);
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Sanitizes data from searchParams, sets to null if invalid
    // Missing data here will simply not be displayed
    const sanitizedName = (name !== null && name.length >= MIN_USERNAME_LENGTH && name.length <= MAX_USERNAME_LENGTH && checkUsername(name).status) ? name : null;
    const sanitizedEmail = (email !== null && email.length >= MIN_EMAIL_LENGTH && email.length <= MAX_EMAIL_LENGTH && checkEmail(email).status) ? email : null;

    // Form inputs
    const [password, setPassword] = useState('');
    const [passwordVisible, setPasswordVisible] = useState(false);

    // Form outputs
    const [passwordHighlighted, setPasswordHighlighted] = useState(false);
    const [submitResponse, setSubmitResponse] = useState<string[]>([]);
    const [responseIsError, setResponseIsError] = useState(false);
    const [formLoading, setFormLoading] = useState(false);

    // Handles form submission
    async function handleSubmit() {

        document.body.style.cursor = "wait";

        setFormLoading(true);


        // Clears output fields
        setPasswordHighlighted(false);
        setSubmitResponse([]);

        // Checks validity of password field
        const passwordCheck = checkPassword(password);

        // Returns & populates 'submitResponse' with errors from password field if necessary
        if (!passwordCheck.status) {
            setSubmitResponse(passwordCheck.errors);
            setResponseIsError(true);
            setTimeout(() => {
                setSubmitResponse([]);
                setPasswordHighlighted(false);
            }, 5000);
            document.body.style.cursor = "default";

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
        })

        // Populates 'submitResponse' with either server error or success message
        const data = result.data;
        if (!result.ok) {
            const errorMsg = data.error ?? "Something went wrong. Try again later.";
            setSubmitResponse([errorMsg]);
            setResponseIsError(true);
            setTimeout(() => {
                setSubmitResponse([]);
                setPasswordHighlighted(false);
            }, 5000);
            document.body.style.cursor = "default";
            setFormLoading(false);
            return;
        }

        // Sets success message
        setSubmitResponse(["Success! Password has been reset. Sign in to continue."]);
        setResponseIsError(false);
        setTimeout(() => {
            setSubmitResponse([]);
            setPasswordHighlighted(false);
        }, 3000);
        document.body.style.cursor = "default";
        setFormLoading(false);
        return;

    }

    // Updates form inputs when user navigates back to this page and the input fields are pre-filled 
    // with their previous values (e.g. after a failed login attempt)
    const passwordInputRef = useCallback((node: HTMLInputElement | null) => {
        if (node !== null && node.value !== password) {
            setPassword(node.value);
        }
    }, [password]);

    return resetToken !== undefined ? (
        <div className="flex flex-col p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160">

            <div className="flex flex-row justify-center text-2xl font-semibold mb-2">
                Reset Password
            </div>

            {sanitizedName !== null && <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                <span className="font-bold mr-1">Name:</span>
                {sanitizedName}
            </div>}

            {sanitizedEmail !== null && <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                <span className="font-bold mr-1">Email:</span>
                {sanitizedEmail}
            </div>}

            <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                Enter your new password below and we&apos;ll reset it for you.
            </div>

            <form
                className="flex flex-col"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (formLoading) return;
                    handleSubmit();
                }}
            >
                <div className="flex flex-row relative mx-4 mb-1">
                    <input
                        ref={passwordInputRef}
                        type={passwordVisible ? "text" : "password"}
                        className={`w-full flex justify-center p-2 rounded-md border-2 ${passwordHighlighted ? "border-red-600 text-red-600" : "border-black text-black"}`}
                        placeholder="Password"
                        value={password}
                        onChange={
                            (e) => {
                                setPassword(e.target.value);
                                setPasswordHighlighted(false);
                                setSubmitResponse([]);
                                setResponseIsError(false);
                            }
                        }
                    />
                    <button
                        type="button"
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 hover:cursor-pointer rounded-full p-1 scale-125 hover:bg-stone-400 opacity-75"
                        onClick={() => setPasswordVisible(!passwordVisible)}
                    >
                        {passwordVisible ? <FaEyeSlash /> : <FaEye />}
                    </button>
                </div>
                {submitResponse.length > 0 && (
                    <ul className={`w-full flex flex-col items-start text-sm list-disc mb-1 ${responseIsError ? "text-red-600" : "text-green-600"}`}>
                        {submitResponse.map((error, i) => {
                            return <li key={i} className="mx-7">{error}</li>
                        })}
                        {!responseIsError &&
                            <li className="mx-7 text-black">
                                Click<Link className="mx-1 text-blue-600 underline sm:no-underline hover:underline"
                                    href={`/login${sanitizedEmail ? "?email=" + encodeURIComponent(sanitizedEmail) : ""}`}>here</Link>to sign in.
                            </li>
                        }
                    </ul>
                )}
                <button
                    type="submit"
                    className={`flex flex-row items-center justify-center text-lg font-medium p-2 mx-4 mb-1 rounded-md border-2 border-black text-black 
                        ${formLoading ? "bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait" : "bg-orange-500 hover:bg-[oklch(63.5%_0.213_47.604)] hover:cursor-pointer"}`}
                >
                    <FaKey className="scale-160 ml-2 mr-4" />
                    Reset Password
                </button>
            </form>
        </div>
    ) : (
        <div className="flex flex-col p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160">

            <div className="flex flex-row justify-center text-2xl font-semibold mb-2">
                Reset Password
            </div>

            <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                Error: Invalid token. Try clicking your the link in your inbox again, or send another email link if that does not work.
            </div>

            <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                <Link
                    href={`/reset-password/request${sanitizedEmail ? "?email=" + encodeURIComponent(sanitizedEmail) : ""}`}
                    className="text-blue-600 underline sm:no-underline hover:underline mr-1">Click here
                </Link>
                to request another email link.
            </div>
        </div>
    )
}

export default Page;