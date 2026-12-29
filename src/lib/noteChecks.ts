// Shared (client & server) validation and normalization for users' notes

import { MAX_NOTE_LENGTH } from '@/lib/constants';
import { hasInvisibleCharacters, hasProfanity, normalizeBio, type CheckResponse } from '@/lib/credentialChecks';

// Control characters other than tab & line feed. Never typed, & some can't be saved.
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;

// Cleans up line breaks & spaces like bios. An empty result means there's no note.
export function normalizeNote(note: string): string {
    return normalizeBio(note.replace(/\r\n?/g, '\n').replace(CONTROL_CHARACTERS, ''));
}

// Checks a note after normalizing it. An empty note is valid (it removes the note).
// Notes which others can see ('isPublic') have the same rules as bios.
export function checkNote(note: string, isPublic = false): CheckResponse {
    const errors: string[] = [];
    note = normalizeNote(note);
    if (note.length > MAX_NOTE_LENGTH) {
        errors.push(`Note must be no more than ${MAX_NOTE_LENGTH} characters long.`);
    }
    if (isPublic && hasInvisibleCharacters(note)) {
        errors.push('Public notes must not contain invisible or text-direction characters.');
    }
    if (isPublic && hasProfanity(note)) {
        errors.push('Public notes must not contain profanity.');
    }
    return { status: errors.length === 0, errors };
}
