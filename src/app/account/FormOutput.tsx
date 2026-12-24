import type { FormMessage } from '@/lib/useFormStatus';

// Displays the message from 'useFormStatus' under a form. Displays nothing if there is none.
const FormOutput = ({ message }: { message: FormMessage }) => {
    if (message === null) return null;
    return (
        <ul
            className={`mt-1 flex w-full list-disc flex-col items-start text-sm ${message.color === 'red' ? 'text-red-700' : 'text-green-800'}`}
        >
            {message.lines.map((line, i) => {
                return (
                    <li key={i} className="mx-7 text-left">
                        {line}
                    </li>
                );
            })}
        </ul>
    );
};

export default FormOutput;
