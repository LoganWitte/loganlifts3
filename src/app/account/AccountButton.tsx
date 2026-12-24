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
const AccountButton = ({
    children,
    loading,
    onClick,
    disabled = false,
    className = 'mx-4 mt-2',
}: AccountButtonProps) => {
    return (
        <button
            type={onClick === undefined ? 'submit' : 'button'}
            disabled={disabled}
            className={`flex flex-row items-center justify-center rounded-md border-2 border-black p-2 font-medium sm:text-lg ${className} ${
                loading
                    ? 'bg-[oklch(63.5%_0.213_47.604)] text-black hover:cursor-wait'
                    : disabled
                      ? 'bg-stone-300 text-stone-600 hover:cursor-not-allowed'
                      : 'bg-orange-500 text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'
            }`}
            onClick={() => {
                if (loading) return;
                onClick?.();
            }}
        >
            {children}
        </button>
    );
};

export default AccountButton;
