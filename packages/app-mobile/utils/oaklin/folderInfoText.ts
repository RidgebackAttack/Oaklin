import Folder from '@joplin/lib/models/Folder';
import BaseItem from '@joplin/lib/models/BaseItem';
import Setting from '@joplin/lib/models/Setting';
import time from '@joplin/lib/time';
import { FolderIconType } from '@joplin/lib/services/database/types';
import { attachmentModeLabels, effectiveAttachmentMode, ownAttachmentMode } from './attachmentModes';
import { folderOfflineStats } from './offlineFolder';

const formatTime = (ms: number) => ms ? time.formatMsToLocal(ms) : '–';

const offlineStatsLine = async (folderId: string) => {
	const stats = await folderOfflineStats(folderId);
	return stats.total ? `${stats.downloaded} von ${stats.total} (mit Unternotizbüchern)` : 'keine';
};

const iconLabel = (serializedIcon: string) => {
	const icon = Folder.unserializeIcon(serializedIcon);
	if (!icon) return 'keins';
	if (icon.type === FolderIconType.Emoji && icon.emoji) return `Emoji ${icon.emoji}`;
	if (icon.type === FolderIconType.DataUrl && icon.dataUrl) return 'Bild';
	if (icon.type === FolderIconType.FontAwesome && icon.name) return 'Symbol';
	return 'keins';
};

const folderInfoText = async (folderId: string) => {
	const folder = await Folder.load(folderId);
	if (!folder) return 'Notizbuch nicht gefunden.';

	const syncTarget = Setting.value('sync.target');
	const syncItem = syncTarget ? await BaseItem.syncItem(syncTarget, folder.id, { fields: ['sync_time'] }) : null;
	const syncTime = syncItem?.sync_time ?? 0;

	let syncState = 'noch nie synchronisiert';
	if (!syncTarget) syncState = 'keine Synchronisation eingerichtet';
	else if (syncTime && syncTime >= folder.updated_time) syncState = 'aktuell';
	else if (syncTime) syncState = 'Änderung noch nicht hochgeladen';

	const lines = [
		`Erstellt: ${formatTime(folder.created_time)}`,
		`Geändert: ${formatTime(folder.updated_time)}`,
		`Synchronisiert: ${formatTime(syncTime)} (${syncState})`,
		`Symbol: ${iconLabel(folder.icon)}`,
		`Notizen: ${await Folder.noteCount(folder.id)}`,
		`Unternotizbücher: ${(await Folder.subFolderIds(folder.id)).length}`,
		`Anhänge: ${attachmentModeLabels[await effectiveAttachmentMode(folder.id)]}${ownAttachmentMode(folder.id) ? '' : ' (Standard)'}`,
		`Anhänge auf dem Gerät: ${await offlineStatsLine(folder.id)}`,
		`Geteilt: ${folder.share_id ? 'ja' : 'nein'}`,
		`ID: ${folder.id}`,
	];

	if (folder.updated_time > Date.now() + 60 * 1000) {
		lines.push('', '⚠ Die Änderungszeit liegt in der Zukunft. Änderungen von anderen Geräten werden bis dahin für älter gehalten und nicht übernommen.');
	}

	return lines.join('\n');
};

export default folderInfoText;
