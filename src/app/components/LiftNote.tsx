interface LiftNoteProps {
    note: string;
    visibility?: 'Public' | 'Private'; // Shown to the note's owner
}

// A user's note about a lift. Displayed as plain text only. Line breaks are kept, and links aren't clickable.
const LiftNote = ({ note, visibility }: LiftNoteProps) => {
    return (
        <div className="mt-1 text-left">
            <span className="text-xs text-stone-600">{visibility !== undefined ? `${visibility} note` : 'Note'}</span>
            <p className="text-sm wrap-anywhere whitespace-pre-wrap">{note}</p>
        </div>
    );
};

export default LiftNote;
