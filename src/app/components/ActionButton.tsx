import type { ReactNode } from 'react';

interface ActionButtonProps {
    label: string;
    icon: ReactNode;
    onClick: () => void;
    disabled: boolean;
    loading: boolean;
    // Smaller text & padding, e.g. for each lift in a list
    small?: boolean;
    // Greys out the button while disabled. Otherwise it looks the same, e.g. while another button's action is in progress.
    greyWhenDisabled?: boolean;
}

// Button for an action on a single item (e.g. edit, delete), usually displayed in a row
const ActionButton = ({ label, icon, onClick, disabled, loading, small = false, greyWhenDisabled = false }: ActionButtonProps) => {
    return (
        <button
            type="button"
            className={`flex flex-row items-center justify-center font-medium py-1 rounded-md border-2 border-black
                ${small ? "gap-1 text-sm px-2" : "gap-2 px-3"}
                ${loading ? "text-black bg-[oklch(63.5%_0.213_47.604)] hover:cursor-wait" :
                    (disabled && greyWhenDisabled) ? "bg-stone-300 text-stone-600 hover:cursor-not-allowed" :
                        "text-black bg-orange-500 hover:bg-[oklch(63.5%_0.213_47.604)] hover:cursor-pointer"}`}
            onClick={() => {
                if (disabled) return;
                onClick();
            }}
        >
            {icon}
            {label}
        </button>
    );
}

export default ActionButton;
