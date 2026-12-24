// Small label displayed under an exercise's name (category, body parts, tags)
const Tag = ({ tag }: { tag: string }) => {
    return (
        <span className="m-0.5 inline-block h-fit w-fit rounded-md bg-slate-300 px-1 py-0.5 font-semibold">{tag}</span>
    );
};

export default Tag;
