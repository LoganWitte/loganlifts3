// Saves unfinished input on the user's device (e.g. a note they haven't saved yet), so it isn't lost if they leave the page
// or it reloads. Phones often reload the installed app after switching to another one.
// Drafts are kept per user, & removed after DRAFT_HOURS or when signing out. Losing one is never a problem for the site, so
// errors (e.g. storage is turned off) are ignored.

const PREFIX = 'draft:';
const DRAFT_HOURS = 12;

type StoredDraft = { savedAt: number; value: unknown };

function getKey(userId: string, name: string): string {
    return `${PREFIX}${userId}:${name}`;
}

// Removes every draft, or only those older than DRAFT_HOURS
function removeDrafts(onlyExpired: boolean): void {
    const oldest = Date.now() - DRAFT_HOURS * 60 * 60 * 1000;
    for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(PREFIX)) continue;
        if (onlyExpired && readStored(key).savedAt >= oldest) continue;
        localStorage.removeItem(key);
    }
}

// Unreadable drafts are treated as expired
function readStored(key: string): StoredDraft {
    try {
        const stored = JSON.parse(localStorage.getItem(key) ?? '');
        if (typeof stored?.savedAt === 'number') return stored;
    } catch {}
    return { savedAt: 0, value: null };
}

export function saveDraft(userId: string, name: string, value: unknown): void {
    try {
        const stored: StoredDraft = { savedAt: Date.now(), value };
        localStorage.setItem(getKey(userId, name), JSON.stringify(stored));
    } catch {}
}

// Returns null if there's no draft. Only call this in the browser.
export function readDraft<T>(userId: string, name: string): T | null {
    try {
        removeDrafts(true);
        return readStored(getKey(userId, name)).value as T | null;
    } catch {
        return null;
    }
}

export function removeDraft(userId: string, name: string): void {
    try {
        localStorage.removeItem(getKey(userId, name));
    } catch {}
}

export function clearDrafts(): void {
    try {
        removeDrafts(false);
    } catch {}
}
