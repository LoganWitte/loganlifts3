// Shared (client & server) validation and normalization for the names of users' machines

import { MAX_MACHINE_NAME_LENGTH } from '@/lib/constants';
import type { CheckResponse } from '@/lib/credentialChecks';
import type { Machine } from '@/lib/models';

// Control characters, & any spaces in a row
const EXTRA_SPACES = /[\s\u0000-\u001F\u007F-\u009F]+/g;

export function normalizeMachineName(name: string): string {
    return name.replace(EXTRA_SPACES, ' ').trim();
}

// Checks a name after normalizing it. 'otherMachines' are the user's others, as two can't have the same name.
export function checkMachineName(name: string, otherMachines: Machine[]): CheckResponse {
    const errors: string[] = [];
    name = normalizeMachineName(name);
    if (name.length === 0) {
        errors.push('Enter a name.');
    }
    if (name.length > MAX_MACHINE_NAME_LENGTH) {
        errors.push(`Name must be no more than ${MAX_MACHINE_NAME_LENGTH} characters long.`);
    }
    if (otherMachines.some((other) => other.name.toLowerCase() === name.toLowerCase())) {
        errors.push('You already have a machine with this name.');
    }
    return { status: errors.length === 0, errors };
}
