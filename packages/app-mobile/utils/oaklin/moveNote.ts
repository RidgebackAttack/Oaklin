// Oaklin: request to move a note into another notebook (left swipe in the note list), shown by MoveNoteDialog
export interface MoveNoteRequest {
	noteId: string;
	title: string;
	currentFolderId: string;
}

type Listener = (request: MoveNoteRequest|null)=> void;

const listeners = new Set<Listener>();
let current: MoveNoteRequest|null = null;

export const openMoveNote = (request: MoveNoteRequest) => {
	current = request;
	for (const listener of listeners) listener(current);
};

export const closeMoveNote = () => {
	current = null;
	for (const listener of listeners) listener(null);
};

export const onMoveNoteChanged = (listener: Listener) => {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
};

export const currentMoveNote = () => current;
