import Note from '@joplin/lib/models/Note';
import Setting from '@joplin/lib/models/Setting';
import { stateUtils } from '@joplin/lib/reducer';
import { pinnedNoteIds } from './pinnedNotes';

// Oaklin: order of notes for "previous/next note". Lists register their order; opening a note from a list makes
// that order the active one. Notes opened from elsewhere use the order of their notebook.
export type SequenceSource = 'notes'|'search'|'other';

export interface NoteNeighbour {
	id: string;
	title: string;
}

export interface NoteNeighbours {
	previous: NoteNeighbour|null;
	next: NoteNeighbour|null;
}

const lists = new Map<SequenceSource, string[]>();
let active: string[] = [];

export const registerSequence = (source: SequenceSource, noteIds: string[]) => {
	lists.set(source, noteIds);
};

export const activateSequence = (source: SequenceSource, noteIds?: string[]) => {
	active = noteIds ?? lists.get(source) ?? [];
};

const notebookSequence = async (folderId: string) => {
	const notes = await Note.previews(folderId, {
		order: stateUtils.notesOrder({
			'notes.sortOrder.field': Setting.value('notes.sortOrder.field'),
			'notes.sortOrder.reverse': Setting.value('notes.sortOrder.reverse'),
		}),
		uncompletedTodosOnTop: Setting.value('uncompletedTodosOnTop'),
		showCompletedTodos: Setting.value('showCompletedTodos'),
		fields: ['id'],
	});
	const pinned = await pinnedNoteIds();
	const ids = notes.map(note => note.id);
	return ids.filter(id => pinned.has(id)).concat(ids.filter(id => !pinned.has(id)));
};

const neighbour = async (noteId: string|undefined): Promise<NoteNeighbour|null> => {
	if (!noteId) return null;
	const note = await Note.load(noteId, { fields: ['id', 'title', 'deleted_time', 'encryption_applied'] });
	if (!note || note.deleted_time) return null;
	return { id: note.id, title: note.encryption_applied ? '…' : (note.title || 'Ohne Titel') };
};

export const noteNeighbours = async (noteId: string, folderId: string): Promise<NoteNeighbours> => {
	if (!active.includes(noteId) && folderId) active = await notebookSequence(folderId);
	const index = active.indexOf(noteId);
	if (index < 0) return { previous: null, next: null };
	return {
		previous: await neighbour(active[index - 1]),
		next: await neighbour(active[index + 1]),
	};
};
