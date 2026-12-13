import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Folder from '@joplin/lib/models/Folder';
import Resource from '@joplin/lib/models/Resource';
import { FolderEntity, FolderIconType } from '@joplin/lib/services/database/types';
import { themeStyle } from '../global-style';
import { folderIdsInTree } from '../../utils/oaklin/attachmentModes';

interface Props {
	themeId: number;
	folder: FolderEntity;
	folders: FolderEntity[];
	noteCount: number;
}

const height = 150;

// Oaklin: picture at the top of a notebook's note list: a photo from its notes, otherwise its image icon
const NotebookBanner: React.FC<Props> = ({ themeId, folder, folders, noteCount }) => {
	const theme = themeStyle(themeId);
	const [photo, setPhoto] = useState<string|null>(null);
	const icon = useMemo(() => folder?.icon ? Folder.unserializeIcon(folder.icon) : null, [folder?.icon]);
	const imageIcon = icon?.type === FolderIconType.DataUrl ? icon.dataUrl : null;
	const emoji = icon?.type === FolderIconType.Emoji ? icon.emoji : null;

	useEffect(() => {
		let cancelled = false;
		setPhoto(null);
		if (!folder?.id) return () => {};
		void (async () => {
			const resource = await Resource.oaklinBannerImage(await folderIdsInTree(folder.id));
			if (!cancelled && resource) setPhoto(`file://${Resource.fullPath(resource)}?t=${resource.updated_time}`);
		})();
		return () => {
			cancelled = true;
		};
	}, [folder?.id, noteCount]);

	if (!folder || (!photo && !imageIcon)) return null;

	const subfolderCount = folders.filter(f => f.parent_id === folder.id).length;
	const details = [
		noteCount === 1 ? '1 Notiz' : `${noteCount} Notizen`,
		subfolderCount ? (subfolderCount === 1 ? '1 Unternotizbuch' : `${subfolderCount} Unternotizbücher`) : '',
	].filter(t => !!t).join(' · ');

	return (
		<View style={[styles.banner, { backgroundColor: theme.backgroundColor2 }]} accessibilityElementsHidden={true} importantForAccessibility='no-hide-descendants'>
			{photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode='cover'/> : (
				<Image source={{ uri: imageIcon }} style={styles.iconBackdrop} resizeMode='contain'/>
			)}
			<Svg style={StyleSheet.absoluteFill} width='100%' height='100%'>
				<Defs>
					<LinearGradient id='shade' x1='0' y1='0' x2='0' y2='1'>
						<Stop offset='0.35' stopColor='#000000' stopOpacity='0'/>
						<Stop offset='1' stopColor='#000000' stopOpacity='0.65'/>
					</LinearGradient>
				</Defs>
				<Rect x='0' y='0' width='100%' height='100%' fill='url(#shade)'/>
			</Svg>
			<View style={styles.caption}>
				{imageIcon ? <Image source={{ uri: imageIcon }} style={styles.icon} resizeMode='contain'/> : emoji ? <Text style={styles.emoji}>{emoji}</Text> : null}
				<View style={styles.captionText}>
					<Text style={[styles.title, { fontFamily: theme.appFontFamily }]} numberOfLines={1}>{folder.title}</Text>
					<Text style={[styles.details, { fontFamily: theme.appFontFamily }]} numberOfLines={1}>{details}</Text>
				</View>
			</View>
		</View>
	);
};

const styles = StyleSheet.create({
	banner: {
		height,
		overflow: 'hidden',
		marginBottom: 4,
	},
	iconBackdrop: {
		position: 'absolute',
		right: -20,
		top: -10,
		width: height + 20,
		height: height + 20,
		opacity: 0.35,
	},
	caption: {
		position: 'absolute',
		left: 14,
		right: 14,
		bottom: 12,
		flexDirection: 'row',
		alignItems: 'center',
	},
	captionText: {
		flexShrink: 1,
	},
	icon: {
		width: 36,
		height: 36,
		marginRight: 10,
	},
	emoji: {
		fontSize: 30,
		marginRight: 10,
	},
	title: {
		color: '#ffffff',
		fontSize: 26,
		fontWeight: 'bold',
		textShadowColor: 'rgba(0,0,0,0.5)',
		textShadowRadius: 4,
	},
	details: {
		color: '#ffffff',
		fontSize: 13,
		opacity: 0.9,
	},
});

export default NotebookBanner;
