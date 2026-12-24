'use client'

import { useState } from 'react';

// Message displayed after submitting a form, or null for none
export type FormMessage = { lines: string[], color: "red" | "green" } | null;

// Tracks whether a form is being submitted, and the message to display afterwards.
// Usage: call 'start' before sending a request, then either 'succeed' or 'fail'. Call 'clear' when an input changes.
export function useFormStatus() {

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<FormMessage>(null);

    function start() {
        document.body.style.cursor = "wait";
        setLoading(true);
        setMessage(null);
    }

    function finish(lines: string[], color: "red" | "green") {
        setMessage({ lines, color });
        document.body.style.cursor = "default";
        setLoading(false);
    }

    return {
        loading,
        message,
        start,
        succeed: (...lines: string[]) => finish(lines, "green"),
        fail: (...lines: string[]) => finish(lines, "red"),
        clear: () => setMessage(null),
    };
}
