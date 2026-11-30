import Tag from '@joplin/lib/models/Tag';

// Oaklin: pinned notes are notes with this tag, so pinning syncs to all devices
export const pinnedTagTitle = 'angeheftet';

type Listener = ()=> void;
const listeners = new Set<Listener>();

export const onPinnedNotesChanged = (listener: Listener) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

export const pinnedNoteIds = async () => {
	const tag = await Tag.loadByTitle(pinnedTagTitle);
	if (!tag) return new Set<string>();
	return new Set<string>(await Tag.noteIds(tag.id));
};

export const setNotePinned = async (noteId: string, pinned: boolean) => {
	if (pinned) {
		await Tag.addNoteTagByTitle(noteId, pinnedTagTitle);
	} else {
		const tag = await Tag.loadByTitle(pinnedTagTitle);
		if (tag) await Tag.removeNote(tag.id, noteId);
	}
	for (const listener of listeners) listener();
};
