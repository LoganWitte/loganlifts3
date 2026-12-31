import StatusLabel from './StatusLabel';

// Explains the labels below, displayed near lists which use them
export const LIFT_LABELS_HINT = 'PR: highest estimated 1RM. 1RM: heaviest weight lifted, for any number of reps.';

// Labels for the user's best lifts for an exercise. The same lift is often both.
const LiftLabels = ({ isPr, isHeaviest }: { isPr: boolean; isHeaviest: boolean }) => {
    if (!isPr && !isHeaviest) return null;
    return (
        <span className="flex shrink-0 flex-row gap-1">
            {isPr && <StatusLabel label="PR" color="orange" />}
            {isHeaviest && <StatusLabel label="1RM" color="green" />}
        </span>
    );
};

export default LiftLabels;
