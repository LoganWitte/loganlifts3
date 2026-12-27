// Displays a list of errors under a form field, read out by screen readers ('alert'). Displays nothing if there are none.
// 'compact' is for fields within a grid (e.g. lift inputs), where a long error must not widen its column.
const FieldErrors = ({ errors, compact = false }: { errors: string[]; compact?: boolean }) => {
    if (errors.length === 0) return null;
    return (
        // 'w-0 min-w-full' fills the row's width without widening it
        <div role="alert" className="w-full">
            <ul
                className={`flex list-disc flex-col items-start text-sm text-red-700 ${compact ? 'w-0 min-w-full' : 'mt-1 w-full'}`}
            >
                {errors.map((error, i) => {
                    return (
                        <li key={i} className={`text-left ${compact ? 'ml-5' : 'mx-7'}`}>
                            {error}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default FieldErrors;
