import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View, Image } from 'react-native';
import { connect } from 'react-redux';
import Folder from '@joplin/lib/models/Folder';
import Note from '@joplin/lib/models/Note';
import { FolderEntity, FolderIconType } from '@joplin/lib/services/database/types';
import { getTrashFolderId } from '@joplin/lib/services/trash';
import getConflictFolderId from '@joplin/lib/models/utils/getConflictFolderId';
import shim from '@joplin/lib/shim';
import { themeStyle } from '../global-style';
import { AppState } from '../../utils/types';
import { closeMoveNote, currentMoveNote, onMoveNoteChanged } from '../../utils/oaklin/moveNote';

interface Props {
	themeId: number;
	folders: FolderEntity[];
}

interface Row {
	folder: FolderEntity;
	depth: number;
}

const folderRows = (folders: FolderEntity[]) => {
	const hidden = new Set([getTrashFolderId(), getConflictFolderId()]);
	const children = new Map<string, FolderEntity[]>();
	for (const folder of folders) {
		if (hidden.has(folder.id) || folder.deleted_time) continue;
		const parent = folder.parent_id || '';
		if (!children.has(parent)) children.set(parent, []);
		children.get(parent).push(folder);
	}
	const rows: Row[] = [];
	const add = (parentId: string, depth: number) => {
		const list = (children.get(parentId) ?? []).sort((a, b) => a.title.localeCompare(b.title));
		for (const folder of list) {
			rows.push({ folder, depth });
			if (depth < 10) add(folder.id, depth + 1);
		}
	};
	add('', 0);
	return rows;
};

const FolderIconView: React.FC<{ folder: FolderEntity }> = ({ folder }) => {
	const icon = folder.icon ? Folder.unserializeIcon(folder.icon) : null;
	if (icon?.type === FolderIconType.Emoji) return <Text style={styles.emoji}>{icon.emoji}</Text>;
	if (icon?.type === FolderIconType.DataUrl) return <Image source={{ uri: icon.dataUrl }} style={styles.image}/>;
	return <Text style={styles.emoji}>📒</Text>;
};

// Oaklin: notebook list for moving a single note
const MoveNoteDialog: React.FC<Props> = ({ themeId, folders }) => {
	const [request, setRequest] = useState(currentMoveNote());
	useEffect(() => onMoveNoteChanged(setRequest), []);
	const rows = useMemo(() => request ? folderRows(folders) : [], [folders, request]);
	const theme = themeStyle(themeId);
	if (!request) return null;

	const move = async (folderId: string) => {
		closeMoveNote();
		if (folderId === request.currentFolderId) return;
		try {
			await Note.moveToFolder(request.noteId, folderId);
		} catch (error) {
			await shim.showErrorDialog(error.message);
		}
	};

	return (
		<Modal transparent={true} animationType='fade' visible={true} onRequestClose={closeMoveNote}>
			<Pressable style={styles.backdrop} onPress={closeMoveNote}>
				<Pressable style={[styles.dialog, { backgroundColor: theme.backgroundColor }]} onPress={() => {}}>
					<Text style={[styles.title, { color: theme.color, fontFamily: theme.appFontFamily }]} numberOfLines={2}>„{request.title}“ verschieben nach …</Text>
					<ScrollView style={styles.list}>
						{rows.map(({ folder, depth }) => {
							const current = folder.id === request.currentFolderId;
							return (
								<TouchableOpacity
									key={folder.id}
									style={[styles.row, { paddingLeft: 12 + depth * 20 }, current ? { backgroundColor: theme.selectedColor } : null]}
									onPress={() => { void move(folder.id); }}
									accessibilityRole='button'
								>
									{depth > 0 && <Text style={[styles.angle, { color: theme.colorFaded }]}>└</Text>}
									<FolderIconView folder={folder}/>
									<Text style={[styles.folderTitle, { color: theme.color, fontFamily: theme.appFontFamily }]} numberOfLines={1}>{folder.title}</Text>
								</TouchableOpacity>
							);
						})}
					</ScrollView>
					<TouchableOpacity onPress={closeMoveNote} style={styles.cancel} accessibilityRole='button'>
						<Text style={[styles.cancelText, { color: theme.urlColor, fontFamily: theme.appFontFamily }]}>Abbrechen</Text>
					</TouchableOpacity>
				</Pressable>
			</Pressable>
		</Modal>
	);
};

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		backgroundColor: 'rgba(0,0,0,0.4)',
		justifyContent: 'center',
		padding: 24,
	},
	dialog: {
		borderRadius: 20,
		paddingVertical: 14,
		maxHeight: '80%',
	},
	title: {
		fontSize: 17,
		fontWeight: 'bold',
		paddingHorizontal: 18,
		paddingBottom: 8,
	},
	list: {
		flexGrow: 0,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		paddingVertical: 10,
		paddingRight: 12,
	},
	angle: {
		marginRight: 6,
	},
	emoji: {
		fontSize: 18,
		width: 26,
	},
	image: {
		width: 20,
		height: 20,
		marginRight: 6,
	},
	folderTitle: {
		fontSize: 16,
		flexShrink: 1,
	},
	cancel: {
		alignSelf: 'flex-end',
		paddingHorizontal: 18,
		paddingTop: 10,
	},
	cancelText: {
		fontSize: 15,
		fontWeight: 'bold',
	},
});

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	folders: state.folders,
}))(MoveNoteDialog);
