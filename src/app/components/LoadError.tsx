import { RotateCcw } from 'lucide-react';
import ActionButton from './ActionButton';

interface LoadErrorProps {
    error: string;
    onRetry: () => void;
}

// Displays why data couldn't be loaded, with a button to try again. The installed app (see manifest.ts) has no browser
// buttons, so users can't reload the page themselves.
const LoadError = ({ error, onRetry }: LoadErrorProps) => {
    return (
        <div className="col-span-full flex flex-col items-center gap-2 py-2">
            <p role="alert" className="text-center text-sm text-red-700">
                {error}
            </p>
            <ActionButton
                small
                label="Try again"
                icon={<RotateCcw size={16} />}
                disabled={false}
                loading={false}
                onClick={onRetry}
            />
        </div>
    );
};

export default LoadError;
