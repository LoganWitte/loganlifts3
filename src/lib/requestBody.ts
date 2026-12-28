// Helpers for reading requests sent to the API routes, which may contain anything.

// Reads a request's JSON body. Returns an empty object if it's missing, or isn't a JSON object, so the route's own
// checks respond with an error as if each value was missing.
export async function readJsonBody(req: Request) {
    const body = await req.json().catch(() => null);
    return typeof body === 'object' && body !== null && !Array.isArray(body) ? body : {};
}

// Returns a value from the body if it's a string, or an empty string for anything else
export function toStringValue(value: unknown): string {
    return typeof value === 'string' ? value : '';
}
