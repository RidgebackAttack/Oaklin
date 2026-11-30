import Note from '@joplin/lib/models/Note';
import Resource from '@joplin/lib/models/Resource';
import { ResourceEntity } from '@joplin/lib/services/database/types';

export interface NoteAttachments {
	count: number;
	imagePath: string|null;
	// File extension of the first non-image attachment, shown when there is no image
	documentLabel: string|null;
}

const empty: NoteAttachments = { count: 0, imagePath: null, documentLabel: null };
const cache = new Map<string, NoteAttachments>();

const isImage = (resource: ResourceEntity) => (resource.mime ?? '').startsWith('image/');

const extensionOf = (resource: ResourceEntity) => {
	const ext = resource.file_extension || (resource.title ?? '').split('.').pop() || '';
	return ext.length && ext.length <= 5 ? ext.toUpperCase() : 'DATEI';
};

const noteAttachments = async (noteId: string, updatedTime: number) => {
	const key = `${noteId}:${updatedTime}`;
	const cached = cache.get(key);
	if (cached) return cached;

	const note = await Note.load(noteId, { fields: ['id', 'body'] });
	const ids = note?.body ? await Note.linkedResourceIds(note.body) : [];
	let result = empty;
	let waitingForImage = false;

	if (ids.length) {
		const resources: ResourceEntity[] = await Resource.byIds(ids);
		let imagePath: string|null = null;
		for (const resource of resources) {
			if (!isImage(resource) || resource.mime === 'image/svg+xml') continue;
			if (await Resource.isReady(resource)) {
				imagePath = `file://${Resource.fullPath(resource)}`;
				break;
			}
			// Image not downloaded yet: try again next time the card is shown
			waitingForImage = true;
		}
		const firstDocument = resources.find(r => !isImage(r));
		result = {
			count: resources.length,
			imagePath,
			documentLabel: firstDocument ? extensionOf(firstDocument) : null,
		};
	}

	if (cache.size > 500) cache.clear();
	if (!waitingForImage || result.imagePath) cache.set(key, result);
	return result;
};

export default noteAttachments;
