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
const ActionButton = ({
    label,
    icon,
    onClick,
    disabled,
    loading,
    small = false,
    greyWhenDisabled = false,
}: ActionButtonProps) => {
    return (
        <button
            type="button"
            className={`flex flex-row items-center justify-center rounded-md border-2 border-black py-1 font-medium ${small ? 'gap-1 px-2 text-sm' : 'gap-2 px-3'} ${
                loading
                    ? 'bg-[oklch(63.5%_0.213_47.604)] text-black hover:cursor-wait'
                    : disabled && greyWhenDisabled
                      ? 'bg-stone-300 text-stone-600 hover:cursor-not-allowed'
                      : 'bg-orange-500 text-black hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)]'
            }`}
            onClick={() => {
                if (disabled) return;
                onClick();
            }}
        >
            {icon}
            {label}
        </button>
    );
};

export default ActionButton;
