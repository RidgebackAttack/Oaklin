import { NativeModules } from 'react-native';
import Note from '@joplin/lib/models/Note';
import Setting from '@joplin/lib/models/Setting';
import { NoteEntity } from '@joplin/lib/services/database/types';

interface RecentEntry {
	id: string;
	time: number;
}

export interface RecentNote {
	id: string;
	title: string;
	parentId: string;
	time: number;
}

const maxEntries = 20;
const widgetEntries = 4;

const entries = (): RecentEntry[] => (Setting.value('oaklin.recentNotes') ?? []).filter((entry: RecentEntry) => entry && entry.id);

export const recentNotes = async (limit: number): Promise<RecentNote[]> => {
	const list = entries();
	if (!list.length) return [];
	const notes: NoteEntity[] = await Note.byIds(list.map(entry => entry.id), { fields: ['id', 'title', 'parent_id', 'deleted_time', 'is_conflict'] });
	const byId = new Map(notes.filter(note => !note.deleted_time && !note.is_conflict).map(note => [note.id, note]));
	return list
		.filter(entry => byId.has(entry.id))
		.slice(0, limit)
		.map(entry => {
			const note = byId.get(entry.id);
			return { id: note.id, title: note.title || 'Ohne Titel', parentId: note.parent_id, time: entry.time };
		});
};

export const updateRecentNotesWidget = async () => {
	const widget = NativeModules.OaklinWidget;
	if (!widget) return;
	const notes = await recentNotes(widgetEntries);
	widget.setRecentNotes(JSON.stringify(notes.map(note => ({ id: note.id, title: note.title, time: note.time }))));
};

export const recordRecentNote = (noteId: string) => {
	const list = [{ id: noteId, time: Date.now() }, ...entries().filter(entry => entry.id !== noteId)].slice(0, maxEntries);
	Setting.setValue('oaklin.recentNotes', list);
	void updateRecentNotesWidget();
};
