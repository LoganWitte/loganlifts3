// Label displayed next to an exercise's name for the user's own exercises (custom, suggested, rejected)
const StatusLabel = ({ label, color }: { label: string; color: 'orange' | 'green' | 'red' }) => {
    return (
        <span
            className={`h-fit w-fit rounded-md border border-black px-1 py-0.5 text-xs font-semibold ${color === 'orange' ? 'bg-orange-500' : color === 'green' ? 'bg-green-300' : 'bg-red-300'}`}
        >
            {label}
        </span>
    );
};

export default StatusLabel;
