// Client-side 'fetch' for this project's API routes, used by forms.
// Never throws: if the server can't be reached (e.g. no internet connection) or doesn't respond with JSON (e.g. it crashed),
// 'ok' is false & 'data.error' has a message to display. Forms can then handle it like any other error from the route.

type FetchJsonResult = {
    ok: boolean;
    // undefined if there was no usable response, so the request may or may not have worked
    status?: number;
    data: Awaited<ReturnType<Response['json']>>; // Response body, as returned by the route
};

export async function fetchJson(url: string, options?: RequestInit): Promise<FetchJsonResult> {
    let response: Response;
    try {
        response = await fetch(url, options);
    } catch {
        return {
            ok: false,
            data: { error: 'Server failed to respond. Confirm internet connection or try again later.' },
        };
    }

    try {
        return { ok: response.ok, data: await response.json(), status: response.status };
    } catch {
        return { ok: false, data: { error: 'Something went wrong. Try again later.' } };
    }
}
