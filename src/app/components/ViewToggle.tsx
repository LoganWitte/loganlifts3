'use client';

import type { ReactNode } from 'react';

interface ViewToggleProps<T extends string> {
    label: string; // Describes the choice to screen readers, e.g. "View lifts by"
    options: { value: T; label: string; icon: ReactNode }[];
    value: T;
    setValue: (value: T) => void;
}

// Buttons for switching between different views of the same data
const ViewToggle = <T extends string>({ label, options, value, setValue }: ViewToggleProps<T>) => {
    return (
        <div
            role="group"
            aria-label={label}
            className="flex w-fit flex-row overflow-hidden rounded-md border-2 border-black"
        >
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={option.value === value}
                    className={`flex flex-row items-center gap-1 border-r border-black px-3 py-1 font-medium -outline-offset-2 last:border-r-0 hover:cursor-pointer ${option.value === value ? 'bg-orange-500' : 'bg-white hover:bg-orange-100'}`}
                    onClick={() => setValue(option.value)}
                >
                    {option.icon}
                    {option.label}
                </button>
            ))}
        </div>
    );
};

export default ViewToggle;
