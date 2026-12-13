import { useCallback, useContext, useMemo } from 'react';
import { Dispatch } from 'redux';
import { _ } from '@joplin/lib/locale';
import NavService from '@joplin/lib/services/NavService';
import { ProfileConfig } from '@joplin/lib/services/profileConfig/types';
import { DialogContext } from '../DialogManager';
import { switchProfile } from '../../services/profiles';

const manageChoice = 'oaklin:manageProfiles';

// Oaklin: with one other profile, switching goes straight to it; with more, a short list opens
const useQuickProfileSwitch = (profileConfig: ProfileConfig, dispatch: Dispatch) => {
	const dialogs = useContext(DialogContext);
	const otherProfiles = useMemo(() => profileConfig?.profiles.filter(profile => profile.id !== profileConfig.currentProfileId) ?? [], [profileConfig]);
	const currentProfile = useMemo(() => profileConfig?.profiles.find(profile => profile.id === profileConfig.currentProfileId) ?? null, [profileConfig]);

	const manageProfiles = useCallback(() => {
		dispatch({ type: 'SIDE_MENU_CLOSE' });
		void NavService.go('ProfileSwitcher');
	}, [dispatch]);

	const switchTo = useCallback(async (profileId: string) => {
		try {
			await switchProfile(profileId);
		} catch (error) {
			dialogs.prompt(_('Error'), _('Could not switch profile: %s', error.message));
		}
	}, [dialogs]);

	const quickSwitch = useCallback(async () => {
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

	return { currentProfile, otherProfiles, quickSwitch, manageProfiles };
};

export default useQuickProfileSwitch;
