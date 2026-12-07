import Note from '@joplin/lib/models/Note';
import Folder from '@joplin/lib/models/Folder';
import Tag from '@joplin/lib/models/Tag';
import Setting from '@joplin/lib/models/Setting';
import uuid from '@joplin/lib/uuid';
import NavService from '@joplin/lib/services/NavService';
import { NoteEntity } from '@joplin/lib/services/database/types';
import { parseTemplate, parseTodoAlarm, ParsedTemplate, TemplateRenderer, templateDefaultValue, TemplateVariableType } from '@joplin/lib/services/oaklin/templateRenderer';

export type TemplateValues = Record<string, string|number|boolean>;

type Listener = ()=> void;
const listeners = new Set<Listener>();
let pickerFolderId: string|null = null;
let pickerOpen = false;

export const openTemplatePicker = (folderId: string|null) => {
	pickerFolderId = folderId;
	pickerOpen = true;
	for (const listener of listeners) listener();
};

export const closeTemplatePicker = () => {
	pickerOpen = false;
	for (const listener of listeners) listener();
};

export const onTemplatePickerChanged = (listener: Listener) => {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
};

export const templatePickerState = () => ({ open: pickerOpen, folderId: pickerFolderId });

export const loadTemplates = () => Note.oaklinTemplates();

export const dateFormat = () => Setting.value('dateFormat') as string;
export const timeFormat = () => Setting.value('timeFormat') as string;

export const defaultValue = (type: TemplateVariableType) => templateDefaultValue(type, dateFormat(), timeFormat());

const isUsableFolder = async (folderId: string|null) => {
	if (!folderId) return false;
	const folder = await Folder.load(folderId);
	return !!folder && !folder.deleted_time && !folder.encryption_applied;
};

export const createNoteFromTemplate = async (template: NoteEntity, parsed: ParsedTemplate, values: TemplateValues, fallbackFolderId: string|null) => {
	const noteId = uuid.create();
	const renderer = new TemplateRenderer(values, { dateFormat: dateFormat(), timeFormat: timeFormat(), noteId });

	const title = parsed.title !== null ? renderer.render(parsed.title) : template.title;
	const body = renderer.render(parsed.content);

	let folderId = parsed.notebook ? renderer.render(parsed.notebook).trim() : '';
	if (!await isUsableFolder(folderId)) folderId = fallbackFolderId ?? '';
	if (!await isUsableFolder(folderId)) {
		const folders = await Folder.all({ fields: ['id', 'title', 'deleted_time'] });
		folderId = folders.find(f => !f.deleted_time && !['templates', 'vorlagen'].includes((f.title ?? '').toLowerCase()))?.id ?? '';
	}

	const note: NoteEntity = {
		id: noteId,
		title: title.trim(),
		body,
		parent_id: folderId,
		is_todo: template.is_todo ? 1 : 0,
	};

	if (parsed.todoAlarm && template.is_todo) {
		const alarm = parseTodoAlarm(renderer.render(parsed.todoAlarm));
		if (alarm) note.todo_due = alarm;
	}

	await Note.save(note, { isNew: true });

	if (parsed.tags) {
		const tags = renderer.render(parsed.tags).split(',').map(t => t.trim()).filter(t => t);
		if (tags.length) await Tag.setNoteTagsByTitles(noteId, tags);
	}

	await NavService.go('Note', { noteId, folderId });
	return noteId;
};

export { parseTemplate };
