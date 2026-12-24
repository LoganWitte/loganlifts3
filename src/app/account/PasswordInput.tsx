'use client';

import { useState } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa6';

interface PasswordInputProps {
    label: string;
    autoComplete: 'current-password' | 'new-password';
    value: string;
    onChange: (value: string) => void;
    highlighted: boolean;
    // Spacing
    className: string;
}

// Password field with a button to show / hide what's typed
const PasswordInput = ({ label, autoComplete, value, onChange, highlighted, className }: PasswordInputProps) => {
    const [visible, setVisible] = useState(false);

    return (
        <div className={`relative flex flex-row ${className}`}>
            <input
                type={visible ? 'text' : 'password'}
                aria-label={label}
                autoComplete={autoComplete}
                className={`flex w-full justify-center rounded-md border-2 p-2 ${highlighted ? 'border-red-600 text-red-700' : 'border-black text-black'} `}
                placeholder={label}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />

            <button
                type="button"
                className="absolute top-1/2 right-2 -translate-y-1/2 scale-125 transform rounded-full p-1 opacity-75 hover:cursor-pointer hover:bg-stone-400"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}
            >
                {visible ? <FaEyeSlash /> : <FaEye />}
            </button>
        </div>
    );
};

export default PasswordInput;
