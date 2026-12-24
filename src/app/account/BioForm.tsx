'use client'

import { useSession } from 'next-auth/react';
import { useMemo, useState } from 'react';
import { FaAddressCard, FaTrash } from 'react-icons/fa6';
import FieldErrors from '@/app/components/FieldErrors';
import { MAX_BIO_LENGTH } from '@/lib/constants';
import { checkBio, normalizeBio } from '@/lib/credentialChecks';
import { fetchJson } from '@/lib/fetchJson';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// 'Update bio' section of '/account'
const BioForm = () => {

    const { data: session, update } = useSession();

    // null until the user edits the bio field, which shows the current bio until then
    const [draft, setDraft] = useState<string | null>(null);
    // Value returned by '/api/account/bio' after saving. Takes priority over the session value, so a stale value
    // is never displayed while (or if) the session is still refreshing.
    const [saved, setSaved] = useState<{ value: string | null } | null>(null);
    const [errors, setErrors] = useState<string[]>([]);
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    const currentBio: string | null = saved !== null ? saved.value : (session?.user?.bio ?? null);

    // The bio field's value: the user's edits, or the current bio if they haven't edited it
    const input: string = draft ?? currentBio ?? "";

    // Counted on the normalized text, matching 'checkBio'
    const length: number = useMemo(() => normalizeBio(input).length, [input]);

    // Sends a bio update ('POST' to set, 'DELETE' to remove) to '/api/account/bio', displaying the result
    async function submitBio(method: 'POST' | 'DELETE', successMessage: string) {

        setErrors([]);
        start();
        const { ok, data } = await fetchJson('/api/account/bio', {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: method === 'POST' ? JSON.stringify({ bio: input }) : undefined,
        });

        // Displays error / success from above endpoint
        if (!ok) {
            setErrors(data.details?.bio ?? []);
            fail(data.error ?? "Something went wrong. Try again later.");
            return;
        }

        setSaved({ value: data.bio });
        setDraft(null); // Shows the saved (normalized) bio in the field
        succeed(successMessage);
        await update(); // Updates { data, status } ('useSession')
    }

    function handleSubmit() {

        // Checks validity of bio field
        const bioCheck = checkBio(input);
        const empty = normalizeBio(input).length === 0;

        if (!bioCheck.status || (empty && currentBio === null)) {
            clear();
            setErrors(!bioCheck.status ? bioCheck.errors : ["Bio missing."]);
            return;
        }

        // An empty bio removes the existing one
        submitBio('POST', empty ? "Bio removed." : "Bio successfully updated.");
    }

    function handleRemove() {
        const confirmed = window.confirm("Are you sure you would like to remove your bio?");
        if (!confirmed) return;

        submitBio('DELETE', "Bio removed.");
    }

    return (
        <form
            id="bio"
            className="scroll-mt-4 flex flex-col mb-2 min-w-[80%]"
            onSubmit={(e) => {
                e.preventDefault();
                if (loading) return;
                handleSubmit();
            }}
        >

            <h2 className="flex flex-row justify-center sm:text-lg mx-4 font-bold">
                Update bio:
            </h2>

            <textarea
                rows={4}
                className={`
                    p-2 mx-4 rounded-md border-2 mt-1 resize-y
                    ${errors.length > 0 ? "border-red-600 text-red-700" : "border-black text-black"}
                `}
                aria-label="Bio"
                placeholder="Tell others about yourself"
                value={input}
                onChange={(e) => {
                    setDraft(e.target.value);
                    setErrors([]);
                    clear();
                }}
            />

            <div className={`mx-4 text-xs text-right ${length > MAX_BIO_LENGTH ? "text-red-700" : "text-stone-600"}`}>
                {length}/{MAX_BIO_LENGTH}
            </div>

            <FieldErrors errors={errors} />

            <AccountButton loading={loading}>
                <FaAddressCard className="scale-160 ml-2 mr-4" />
                Update bio
            </AccountButton>

            {currentBio !== null && (
                <AccountButton loading={loading} onClick={handleRemove}>
                    <FaTrash className="scale-160 ml-2 mr-4" />
                    Remove bio
                </AccountButton>
            )}

            <FormOutput message={message} />

        </form>
    );
}

export default BioForm;
