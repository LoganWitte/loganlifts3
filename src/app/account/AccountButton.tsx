import type { ReactNode } from 'react';

interface AccountButtonProps {
    children: ReactNode; // Icon & label
    loading: boolean;
    // Submits the form if omitted
    onClick?: () => void;
    disabled?: boolean;
    // Spacing & width
    className?: string;
}

// Full-width button used by every section of '/account'
const AccountButton = ({ children, loading, onClick, disabled = false, className = "mx-4 mt-2" }: AccountButtonProps) => {
    return (
        <button
            type={onClick === undefined ? "submit" : "button"}
            disabled={disabled}
            className={`flex flex-row items-center justify-center sm:text-lg font-medium p-2 rounded-md border-2 border-black ${className}
                ${loading ? "text-black bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait"
                    : disabled ? "bg-stone-300 text-stone-600 hover:cursor-not-allowed"
                        : "text-black bg-orange-500 hover:bg-[oklch(63.5%_0.213_47.604)] hover:cursor-pointer"}`}
            onClick={() => {
                if (loading) return;
                onClick?.();
            }}
        >
            {children}
        </button>
    );
}

export default AccountButton;
