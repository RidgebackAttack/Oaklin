import Folder from '@joplin/lib/models/Folder';
import Resource from '@joplin/lib/models/Resource';
import Setting from '@joplin/lib/models/Setting';
import ResourceFetcher from '@joplin/lib/services/ResourceFetcher';
import Logger from '@joplin/utils/Logger';
import { FolderEntity } from '@joplin/lib/services/database/types';

const logger = Logger.create('oaklin/attachmentModes');

export type AttachmentMode = 'always' | 'auto' | 'manual';

export const attachmentModeLabels: Record<AttachmentMode, string> = {
	always: 'Immer laden',
	auto: 'Beim Öffnen laden',
	manual: 'Nur auf Tipp laden',
};

const dayMs = 24 * 60 * 60 * 1000;
const keepOpenedNotesMs = 7 * dayMs;
const maxRememberedNotes = 1000;

const ownModes = (): Record<string, AttachmentMode> => Setting.value('oaklin.folderAttachmentModes') ?? {};
const globalMode = () => Setting.value('sync.resourceDownloadMode') as AttachmentMode;

export const ownAttachmentMode = (folderId: string): AttachmentMode|null => ownModes()[folderId] ?? null;

export const setOwnAttachmentMode = (folderId: string, mode: AttachmentMode|null) => {
	const modes = { ...ownModes() };
	if (mode) modes[folderId] = mode;
	else delete modes[folderId];
	Setting.setValue('oaklin.folderAttachmentModes', modes);
	void ResourceFetcher.instance().autoAddResources();
};

const effectiveModes = (folders: FolderEntity[]) => {
	const own = ownModes();
	const byId = new Map(folders.map(f => [f.id, f]));
	const result = new Map<string, AttachmentMode>();
	const resolve = (folderId: string, depth: number): AttachmentMode => {
		if (result.has(folderId)) return result.get(folderId);
		const folder = byId.get(folderId);
		let mode = own[folderId] ?? null;
		if (!mode && folder?.parent_id && depth < 50) mode = resolve(folder.parent_id, depth + 1);
		if (!mode) mode = globalMode();
		result.set(folderId, mode);
		return mode;
	};
	for (const folder of folders) resolve(folder.id, 0);
	return result;
};

export const effectiveAttachmentMode = async (folderId: string) => {
	const modes = effectiveModes(await Folder.all({ fields: ['id', 'parent_id'] }));
	return modes.get(folderId) ?? globalMode();
};

const hasOwnModes = () => Object.keys(ownModes()).length > 0;

const needToBeFetched = async (limit: number) => {
	if (!hasOwnModes()) return Resource.needToBeFetched(globalMode(), limit);
	const modes = effectiveModes(await Folder.all({ fields: ['id', 'parent_id'] }));
	const alwaysFolderIds = [...modes].filter(([, mode]) => mode === 'always').map(([id]) => id);
	return Resource.needToBeFetchedForFolders(alwaysFolderIds, globalMode() === 'always', limit);
};

export const installAttachmentModes = () => {
	ResourceFetcher.customNeedToBeFetched = needToBeFetched;
};

export const recordNoteOpened = (noteId: string) => recordNotesOpened([noteId]);

export const recordNotesOpened = (noteIds: string[]) => {
	const times: Record<string, number> = { ...(Setting.value('oaklin.noteOpenTimes') ?? {}) };
	const now = Date.now();
	for (const noteId of noteIds) times[noteId] = now;
	const entries = Object.entries(times);
	if (entries.length > maxRememberedNotes) {
		entries.sort((a, b) => b[1] - a[1]);
		Setting.setValue('oaklin.noteOpenTimes', Object.fromEntries(entries.slice(0, maxRememberedNotes)));
	} else {
		Setting.setValue('oaklin.noteOpenTimes', times);
	}
};

// Removes local copies of attachments in notebooks that load attachments on demand.
// Attachments of notes opened in the last week are kept unless `includeRecent` is set.
export const cleanUpAttachments = async (onlyFolderIds: string[]|null = null, includeRecent = false) => {
	const syncTarget = Setting.value('sync.target');
	if (!syncTarget) return 0;

	const modes = effectiveModes(await Folder.all({ fields: ['id', 'parent_id'] }));
	let folderIds = [...modes].filter(([, mode]) => mode !== 'always').map(([id]) => id);
	if (onlyFolderIds) folderIds = folderIds.filter(id => onlyFolderIds.includes(id));
	if (!folderIds.length) return 0;

	const openTimes: Record<string, number> = Setting.value('oaklin.noteOpenTimes') ?? {};
	const keepAfter = Date.now() - keepOpenedNotesMs;
	const rows = await Resource.evictableResourceNotes(folderIds, syncTarget);

	const recentlyUsed = new Set<string>();
	if (!includeRecent) {
		for (const row of rows) {
			if ((openTimes[row.note_id] ?? 0) > keepAfter) recentlyUsed.add(row.resource_id);
		}
	}

	const toEvict = [...new Set(rows.map(r => r.resource_id))].filter(id => !recentlyUsed.has(id));
	for (const resourceId of toEvict) {
		try {
			await Resource.evictLocalCopy(resourceId);
		} catch (error) {
			logger.warn(`Could not remove local copy of ${resourceId}`, error);
		}
	}
	logger.info(`Removed local copies of ${toEvict.length} attachments`);
	return toEvict.length;
};

export const scheduledCleanUp = async () => {
	const last = Setting.value('oaklin.attachmentCleanupTime');
	if (Date.now() - last < dayMs) return;
	Setting.setValue('oaklin.attachmentCleanupTime', Date.now());
	await cleanUpAttachments();
};

export const folderIdsInTree = async (folderId: string) => {
	const folders = await Folder.all({ fields: ['id', 'parent_id'] });
	const ids = [folderId];
	for (let i = 0; i < ids.length; i++) {
		for (const folder of folders) {
			if (folder.parent_id === ids[i]) ids.push(folder.id);
		}
	}
	return ids;
};
