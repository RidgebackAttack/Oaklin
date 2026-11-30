import Note from '@joplin/lib/models/Note';
import Resource from '@joplin/lib/models/Resource';
import { ResourceEntity } from '@joplin/lib/services/database/types';
import Setting from '@joplin/lib/models/Setting';
import { NativeModules, Platform } from 'react-native';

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

const pdfThumbnail = async (resource: ResourceEntity) => {
	const renderer = NativeModules.OaklinPdfThumbnail;
	if (Platform.OS !== 'android' || !renderer) return null;
	try {
		const output = `${Setting.value('cacheDir')}/oaklin-pdf-thumbnails/${resource.id}-${resource.updated_time}.jpg`;
		const path: string = await renderer.renderFirstPage(Resource.fullPath(resource), output, 240);
		return `file://${path}`;
	} catch {
		return null;
	}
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
		if (!imagePath) {
			const pdf = resources.find(r => r.mime === 'application/pdf');
			if (pdf && await Resource.isReady(pdf)) imagePath = await pdfThumbnail(pdf);
			else if (pdf) waitingForImage = true;
		}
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
