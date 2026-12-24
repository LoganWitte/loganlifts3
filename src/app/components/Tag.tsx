// Small label displayed under an exercise's name (category, body parts, tags)
const Tag = ({ tag }: { tag: string }) => {
    return (
        <span className="w-fit h-fit px-1 py-0.5 m-0.5 inline-block font-semibold bg-slate-300 rounded-md">{tag}</span>
    );
}

export default Tag;
