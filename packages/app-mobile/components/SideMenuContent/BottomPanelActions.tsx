import * as React from 'react';

import { ProfileConfig } from '@joplin/lib/services/profileConfig/types';
import SidebarIcon, { IconStyle } from './SidebarIcon';
import SideMenuItem, { ToggleState } from './SideMenuItem';
import { _ } from '@joplin/lib/locale';
import { Dispatch } from 'redux';
import NavService from '@joplin/lib/services/NavService';
import { StyleProp } from 'react-native';
import { useCallback } from 'react';
import useQuickProfileSwitch from '../oaklin/useQuickProfileSwitch';

interface Props {
	dispatch: Dispatch;
	profileConfig: ProfileConfig;
	iconStyle: StyleProp<IconStyle>;
	themeId: number;
}

const BottomPanelActions: React.FC<Props> = props => {
	type SidebarButtonOptions = {
		onPress: ()=> void;
		onLongPress?: ()=> void;
	};
	const renderSidebarButton = (
		key: string,
		title: string,
		iconName: string,
		{ onPress, onLongPress }: SidebarButtonOptions,
	) => {
		const icon = <SidebarIcon icon={`ionicon ${iconName}`} style={props.iconStyle} />;

		return (
			<SideMenuItem
				key={key}
				text={title}
				touchableProps={{
					onPress: onPress,
					onLongPress,
				}}
				depth={0}
				selected={false}
				icon={icon}
				themeId={props.themeId}
				toggleState={ToggleState.Hidden}
			/>
		);
	};
	const tagButton_press = useCallback(() => {
		props.dispatch({ type: 'SIDE_MENU_CLOSE' });
		void NavService.go('Tags');
	}, [props.dispatch]);

	const { otherProfiles, quickSwitch, manageProfiles } = useQuickProfileSwitch(props.profileConfig, props.dispatch);

	const configButton_press = useCallback(() => {
		props.dispatch({ type: 'SIDE_MENU_CLOSE' });
		void NavService.go('Config');
	}, [props.dispatch]);

	const newFolderButton_press = useCallback(() => {
		props.dispatch({ type: 'SIDE_MENU_CLOSE' });
		void NavService.go('Folder', { folderId: null });
	}, [props.dispatch]);

	const items = [];

	items.push(renderSidebarButton('newFolder_button', _('New Notebook'), 'folder-open-outline', { onPress: newFolderButton_press }));
	items.push(renderSidebarButton('tag_button', _('Tags'), 'pricetag-outline', { onPress: tagButton_press }));

	if (props.profileConfig && props.profileConfig.profiles.length > 1) {
		const title = otherProfiles.length === 1 ? `Zu „${otherProfiles[0].name}“ wechseln` : _('Switch profile');
		items.push(renderSidebarButton('switchProfile_button', title, 'people-circle-outline', { onPress: () => { void quickSwitch(); }, onLongPress: manageProfiles }));
	}

	items.push(renderSidebarButton('config_button', _('Configuration'), 'settings-outline', { onPress: configButton_press }));

	return <>
		{items}
	</>;
};

export default BottomPanelActions;
