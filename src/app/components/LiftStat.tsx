// Label & value pair displayed within a lift
const LiftStat = ({ label, value }: { label: string; value: string }) => {
    return (
        <div className="flex flex-col">
            <span className="text-xs text-stone-600">{label}</span>
            <span className="font-semibold">{value}</span>
        </div>
    );
};

export default LiftStat;
