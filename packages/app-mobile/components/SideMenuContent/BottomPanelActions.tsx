import * as React from 'react';

import { ProfileConfig } from '@joplin/lib/services/profileConfig/types';
import SidebarIcon, { IconStyle } from './SidebarIcon';
import SideMenuItem, { ToggleState } from './SideMenuItem';
import { _ } from '@joplin/lib/locale';
import { Dispatch } from 'redux';
import NavService from '@joplin/lib/services/NavService';
import { StyleProp } from 'react-native';
import { useCallback, useContext, useMemo } from 'react';
import { DialogContext } from '../DialogManager';
import { switchProfile } from '../../services/profiles';

interface Props {
	dispatch: Dispatch;
	profileConfig: ProfileConfig;
	iconStyle: StyleProp<IconStyle>;
	themeId: number;
}

const manageChoice = 'oaklin:manageProfiles';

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

	const dialogs = useContext(DialogContext);
	const otherProfiles = useMemo(() => props.profileConfig?.profiles.filter(profile => profile.id !== props.profileConfig.currentProfileId) ?? [], [props.profileConfig]);

	const manageProfiles = useCallback(() => {
		props.dispatch({ type: 'SIDE_MENU_CLOSE' });
		void NavService.go('ProfileSwitcher');
	}, [props.dispatch]);

	const switchTo = useCallback(async (profileId: string) => {
		try {
			await switchProfile(profileId);
		} catch (error) {
			dialogs.prompt(_('Error'), _('Could not switch profile: %s', error.message));
		}
	}, [dialogs]);

	// Oaklin: with one other profile the button switches straight to it, with more a short list opens
	const switchProfileButton_press = useCallback(async () => {
		if (otherProfiles.length === 1) {
			await switchTo(otherProfiles[0].id);
			return;
		}
		const choice = await dialogs.showMenu('Profil wechseln', [
			...otherProfiles.map(profile => ({ text: profile.name, id: profile.id })),
			{ text: 'Profile verwalten …', id: manageChoice },
		]);
		if (choice === manageChoice) manageProfiles();
		else await switchTo(choice);
	}, [otherProfiles, dialogs, switchTo, manageProfiles]);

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
		items.push(renderSidebarButton('switchProfile_button', title, 'people-circle-outline', { onPress: () => { void switchProfileButton_press(); }, onLongPress: manageProfiles }));
	}

	items.push(renderSidebarButton('config_button', _('Configuration'), 'settings-outline', { onPress: configButton_press }));

	return <>
		{items}
	</>;
};

export default BottomPanelActions;
