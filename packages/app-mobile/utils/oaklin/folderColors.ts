import { useEffect, useMemo, useState } from 'react';
import { NativeModules } from 'react-native';
import Folder from '@joplin/lib/models/Folder';
import { FolderEntity, FolderIconType } from '@joplin/lib/services/database/types';

// Oaklin: a colour per notebook, taken from its emoji or image icon. Notebooks without an icon use the colour
// of their parent, or a fixed colour from the palette.
const palette = ['#2f5d43', '#a86a35', '#3d6b8c', '#c9a227', '#7a4e8c', '#b03a36', '#46848a', '#6b8e23'];

const iconColors = new Map<string, string|null>();
const pending = new Map<string, Promise<string|null>>();

const hashColor = (id: string) => {
	let hash = 0;
	for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
	return palette[Math.abs(hash) % palette.length];
};

const iconKey = (folder: FolderEntity) => {
	if (!folder.icon) return null;
	const icon = Folder.unserializeIcon(folder.icon);
	if (!icon) return null;
	if (icon.type === FolderIconType.Emoji && icon.emoji) return { key: `e:${icon.emoji}`, value: icon.emoji, isImage: false };
	if (icon.type === FolderIconType.DataUrl && icon.dataUrl) return { key: `i:${icon.dataUrl.length}:${icon.dataUrl.slice(-64)}`, value: icon.dataUrl, isImage: true };
	return null;
};

const loadIconColor = (key: string, value: string, isImage: boolean) => {
	if (!pending.has(key)) {
		const colors = NativeModules.OaklinColors;
		const promise: Promise<string|null> = colors ? colors.iconColor(value, isImage).catch((): null => null) : Promise.resolve(null);
		pending.set(key, promise.then(color => {
			iconColors.set(key, color);
			return color;
		}));
	}
	return pending.get(key);
};

const resolveColors = (folders: FolderEntity[]) => {
	const byId = new Map(folders.map(folder => [folder.id, folder]));
	const result: Record<string, string> = {};
	const colorOf = (folder: FolderEntity, depth: number): string => {
		if (result[folder.id]) return result[folder.id];
		const icon = iconKey(folder);
		const own = icon ? iconColors.get(icon.key) : null;
		const parent = folder.parent_id ? byId.get(folder.parent_id) : null;
		const color = own || (parent && depth < 20 ? colorOf(parent, depth + 1) : hashColor(folder.id));
		result[folder.id] = color;
		return color;
	};
	for (const folder of folders) colorOf(folder, 0);
	return result;
};

export const useFolderColors = (folders: FolderEntity[]) => {
	const [version, setVersion] = useState(0);

	useEffect(() => {
		let cancelled = false;
		const missing = folders.map(iconKey).filter(icon => icon && !iconColors.has(icon.key));
		if (!missing.length) return () => {};
		void Promise.all(missing.map(icon => loadIconColor(icon.key, icon.value, icon.isImage))).then(() => {
			if (!cancelled) setVersion(v => v + 1);
		});
		return () => {
			cancelled = true;
		};
	}, [folders]);

	// eslint-disable-next-line react-hooks/exhaustive-deps -- version changes when icon colours arrive
	return useMemo(() => resolveColors(folders), [folders, version]);
};
