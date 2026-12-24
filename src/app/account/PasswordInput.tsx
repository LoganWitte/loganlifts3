'use client'

import { useState } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa6';

interface PasswordInputProps {
    label: string;
    autoComplete: "current-password" | "new-password";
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
        <div className={`flex flex-row relative ${className}`}>

            <input
                type={visible ? "text" : "password"}
                aria-label={label}
                autoComplete={autoComplete}
                className={`
                    w-full flex justify-center p-2 rounded-md border-2
                    ${highlighted ? "border-red-600 text-red-700" : "border-black text-black"}
                `}
                placeholder={label}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />

            <button
                type="button"
                className="absolute right-2 top-1/2 transform -translate-y-1/2 hover:cursor-pointer rounded-full p-1 scale-125 hover:bg-stone-400 opacity-75"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible(!visible)}
            >
                {visible ? <FaEyeSlash /> : <FaEye />}
            </button>

        </div>
    );
}

export default PasswordInput;
