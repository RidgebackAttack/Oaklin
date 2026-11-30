import * as React from 'react';
import { useCallback, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { FolderEntity, FolderIcon, FolderIconType } from '@joplin/lib/services/database/types';
import { themeStyle } from '../global-style';
import Folder from '@joplin/lib/models/Folder';
import getTrashFolderId from '@joplin/lib/services/trash/getTrashFolderId';
import { _ } from '@joplin/lib/locale';
import useOnLongPressProps from '../../utils/hooks/useOnLongPressProps';
import SideMenuItem, { ToggleState } from './SideMenuItem';
import SidebarIcon from './SidebarIcon';
import { SvgXml } from 'react-native-svg';

const subNotebookTreeSvg = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M11 14h2v8h-2z" fill="${color}"/><path d="M12 2c-2.2 0-3.9 1.4-4.4 3.3C5.9 5.6 4.5 7.1 4.5 9c0 .8.3 1.6.7 2.2-.4.6-.7 1.3-.7 2.1 0 2.1 1.7 3.7 3.8 3.7.9 0 1.7-.3 2.4-.8.4.2.8.3 1.3.3s.9-.1 1.3-.3c.7.5 1.5.8 2.4.8 2.1 0 3.8-1.6 3.8-3.7 0-.8-.3-1.5-.7-2.1.4-.6.7-1.4.7-2.2 0-1.9-1.4-3.4-3.1-3.7C15.9 3.4 14.2 2 12 2z" fill="${color}"/></svg>`;

type FolderEventHandler = (folder: FolderEntity)=> void;
interface FolderItemProps {
	themeId: number;
	hasChildren: boolean;
	collapsed: boolean;
	folder: FolderEntity;
	selected: boolean;
	depth: number;
	alwaysShowFolderIcons: boolean;

	onPress: FolderEventHandler;
	onTogglePress: FolderEventHandler;
	onLongPress: FolderEventHandler;
}

const FolderItem: React.FC<FolderItemProps> = props => {
	const styles = useMemo(() => {
		const theme = themeStyle(props.themeId);

		return StyleSheet.create({
			text: {
				color: theme.color,
			},
			conflictFolderButtonText: {
				color: theme.colorError,
			},
			conflictFolderButtonSelectedText: {
				color: theme.colorErrorSelected,
			},
			folderToggleIcon: {
				...theme.icon,
				fontSize: theme.fontSizeLarger,
				color: theme.color,
			},

			icon: {
				color: theme.color,
			},
		});
	}, [props.themeId]);

	const collapsed = props.collapsed;

	let folderIcon: FolderIcon|string|undefined = Folder.unserializeIcon(props.folder.icon);
	if (!folderIcon) {
		if (props.folder.id === getTrashFolderId()) {
			folderIcon = {
				dataUrl: '',
				emoji: '',
				name: 'ionicon trash-outline',
				type: FolderIconType.FontAwesome,
			};
		} else if (props.alwaysShowFolderIcons) {
			folderIcon = {
				type: FolderIconType.FontAwesome,
				name: collapsed ? 'ionicon folder-outline' : 'ionicon folder-open-outline',
				emoji: '',
				dataUrl: '',
			};
		}
	}

	const onToggle = useCallback(() => {
		props.onTogglePress(props.folder);
	}, [props.folder, props.onTogglePress]);

	const onPress = useCallback(() => {
		props.onPress(props.folder);
	}, [props.folder, props.onPress]);

	const onLongPress = useCallback(() => {
		props.onLongPress(props.folder);
	}, [props.folder, props.onLongPress]);

	const longPressProps = useOnLongPressProps({
		onLongPress,
		actionDescription: _('Show notebook options'),
	});

	const folderTitle = Folder.displayTitle(props.folder);
	const isConflictFolder = props.folder.id === Folder.conflictFolderId();
	const textStyle = useMemo(() => {
		const result = [styles.text];
		if (isConflictFolder) {
			result.push(styles.conflictFolderButtonText);
			if (props.selected) {
				result.push(styles.conflictFolderButtonSelectedText);
			}
		}
		return result;
	}, [styles, props.selected, isConflictFolder]);
	let toggleState = ToggleState.Hidden;
	if (props.hasChildren) {
		toggleState = collapsed ? ToggleState.Collapsed : ToggleState.Expanded;
	}

	const theme = themeStyle(props.themeId);
	const showTreeIcon = !folderIcon && props.depth > 0 && !!theme.oaklinMaterial3;

	const currentProp = { 'aria-current': props.selected };
	return (
		<SideMenuItem
			icon={
				showTreeIcon ? <SvgXml xml={subNotebookTreeSvg(theme.color4)} width={16} height={16} /> : folderIcon && <SidebarIcon icon={folderIcon} style={textStyle} />
			}
			text={folderTitle}
			textStyle={textStyle}
			selected={props.selected}
			depth={props.depth}
			touchableProps={{
				onPress: onPress,
				...longPressProps,
				...currentProp,
				accessibilityHint: _('Opens notebook'),
				accessibilityState: { selected: props.selected },
			}}
			toggleState={toggleState}
			onToggle={onToggle}
			themeId={props.themeId}
		/>
	);
};

export default FolderItem;
