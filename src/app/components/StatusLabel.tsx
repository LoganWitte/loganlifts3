// Label displayed next to an exercise's name for the user's own exercises (custom, suggested, rejected)
const StatusLabel = ({ label, color }: { label: string, color: "orange" | "green" | "red" }) => {
    return (
        <span className={`w-fit h-fit px-1 py-0.5 text-xs font-semibold rounded-md border border-black
            ${color === "orange" ? "bg-orange-500" : color === "green" ? "bg-green-300" : "bg-red-300"}`}>
            {label}
        </span>
    );
}

export default StatusLabel;
