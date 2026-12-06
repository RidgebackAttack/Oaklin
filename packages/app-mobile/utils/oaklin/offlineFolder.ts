import Note from '@joplin/lib/models/Note';
import Resource from '@joplin/lib/models/Resource';
import ResourceFetcher from '@joplin/lib/services/ResourceFetcher';
import { folderIdsInTree, recordNotesOpened } from './attachmentModes';

// Downloads every attachment of a notebook and its sub-notebooks now, e.g. before going somewhere without network.
// The notes count as opened, so the daily clean-up keeps the attachments for at least a week.
export const makeFolderOffline = async (folderId: string) => {
	const folderIds = await folderIdsInTree(folderId);
	const notes = await Note.bodiesInFolders(folderIds);
	const resourceIds = new Set<string>();
	for (const note of notes) {
		for (const id of await Note.linkedResourceIds(note.body ?? '')) resourceIds.add(id);
	}
	recordNotesOpened(notes.map(n => n.id));
	if (resourceIds.size) await ResourceFetcher.instance().markForDownload([...resourceIds]);
	return resourceIds.size;
};

export const folderOfflineStats = async (folderId: string) => {
	return Resource.folderResourceStats(await folderIdsInTree(folderId));
};
