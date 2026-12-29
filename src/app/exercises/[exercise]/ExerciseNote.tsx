'use client';

import { useId, useState } from 'react';
import { useSession } from 'next-auth/react';
import { NotebookPen, Pencil, Save, X } from 'lucide-react';
import { MAX_NOTE_LENGTH } from '@/lib/constants';
import { readDraft, removeDraft, saveDraft } from '@/lib/drafts';
import { fetchJson } from '@/lib/fetchJson';
import { checkNote, normalizeNote } from '@/lib/noteChecks';
import ActionButton from '@/app/components/ActionButton';
import FieldErrors, { getErrorProps } from '@/app/components/FieldErrors';
import { useExerciseContext } from '@/app/components/contextProviders/ExerciseProvider';

// The signed-in user's private note about an exercise, e.g. their form cues or machine settings
const ExerciseNote = ({ exerciseId }: { exerciseId: string }) => {
    const id = useId();
    const { userData, updateUserData } = useExerciseContext();
    const note = userData[exerciseId]?.note ?? null;

    // null while not editing. Kept on the user's device until it's saved, so it isn't lost if they leave the page.
    const userId = useSession().data?.user?.id;
    const draftName = `exercise-note:${exerciseId}`;
    const [draft, setDraft] = useState<string | null>(() =>
        userId !== undefined ? readDraft<string>(userId, draftName) : null,
    );
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);

    function stopEditing() {
        setDraft(null);
        if (userId !== undefined) removeDraft(userId, draftName);
        setErrors([]);
    }

    async function handleSave() {
        if (draft === null || saving) return;
        const check = checkNote(draft);
        if (!check.status) {
            setErrors(check.errors);
            return;
        }

        setSaving(true);
        const { ok, data } = await fetchJson('/api/exercises/userdata', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ exerciseId, note: draft }),
        });
        setSaving(false);

        if (!ok) {
            setErrors(data.details?.note ?? [data.error ?? 'Something went wrong. Try again later.']);
            return;
        }
        updateUserData(exerciseId, { note: data.userData.note });
        stopEditing();
    }

    if (draft === null && note === null) {
        return (
            <button
                type="button"
                className="mb-2 flex flex-row items-center gap-1 text-sm font-medium underline hover:cursor-pointer hover:text-orange-700"
                onClick={() => setDraft('')}
            >
                <NotebookPen size={16} />
                Add a private note
            </button>
        );
    }

    const length = draft === null ? 0 : normalizeNote(draft).length;

    return (
        <div className="mb-2 w-full px-4">
            <div className="flex w-full flex-col rounded-md border-2 border-black bg-white p-3 text-left">
                <div className="mb-1 flex flex-row flex-wrap items-center justify-between gap-x-2">
                    <h2 className="font-semibold">My note</h2>
                    <span className="text-xs text-stone-600">Only you can see this</span>
                </div>

                {draft === null ? (
                    <>
                        {/* Displayed as plain text only. Line breaks are kept. */}
                        <p className="wrap-anywhere whitespace-pre-wrap">{note}</p>
                        <div className="mt-2 flex">
                            <ActionButton
                                small
                                label="Edit note"
                                icon={<Pencil size={16} />}
                                disabled={false}
                                loading={false}
                                onClick={() => setDraft(note)}
                            />
                        </div>
                    </>
                ) : (
                    <>
                        <textarea
                            rows={4}
                            autoFocus // Only displayed after pressing a button to write here
                            {...getErrorProps(id, errors)}
                            aria-label="My note"
                            placeholder="e.g. form cues or machine settings"
                            className={`w-full resize-y rounded-md border-2 p-2 ${errors.length > 0 ? 'border-red-600 text-red-700' : 'border-black'}`}
                            value={draft}
                            onChange={(e) => {
                                setDraft(e.target.value);
                                if (userId !== undefined) saveDraft(userId, draftName, e.target.value);
                                setErrors([]);
                            }}
                        />
                        <div
                            className={`text-right text-xs ${length > MAX_NOTE_LENGTH ? 'text-red-700' : 'text-stone-600'}`}
                        >
                            {length}/{MAX_NOTE_LENGTH}
                        </div>
                        <FieldErrors compact id={id} errors={errors} />
                        <div className="mt-2 flex flex-row items-center gap-2">
                            <ActionButton
                                small
                                label="Save"
                                icon={<Save size={16} />}
                                disabled={saving}
                                loading={saving}
                                onClick={handleSave}
                            />
                            <ActionButton
                                small
                                label="Cancel"
                                icon={<X size={16} />}
                                disabled={saving}
                                loading={false}
                                onClick={stopEditing}
                            />
                            {note !== null && (
                                <span className="text-xs text-stone-600">Save it empty to remove it.</span>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ExerciseNote;
