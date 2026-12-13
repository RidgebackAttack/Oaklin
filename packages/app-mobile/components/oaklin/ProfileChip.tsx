import * as React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Dispatch } from 'redux';
import { ProfileConfig } from '@joplin/lib/services/profileConfig/types';
import { themeStyle } from '../global-style';
import useQuickProfileSwitch from './useQuickProfileSwitch';

interface Props {
	themeId: number;
	profileConfig: ProfileConfig;
	dispatch: Dispatch;
	indent: boolean;
}

const profileColors = ['#2f5d43', '#a86a35', '#3d6b8c', '#7a4e8c', '#46848a', '#b03a36'];

const colorFor = (id: string) => {
	let hash = 0;
	for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
	return profileColors[Math.abs(hash) % profileColors.length];
};

// Oaklin: name of the active profile at the top of the sidebar; tap switches, long press manages profiles
const ProfileChip: React.FC<Props> = ({ themeId, profileConfig, dispatch, indent }) => {
	const theme = themeStyle(themeId);
	const { currentProfile, otherProfiles, quickSwitch, manageProfiles } = useQuickProfileSwitch(profileConfig, dispatch);
	if (!currentProfile || !otherProfiles.length) return null;

	const name = currentProfile.name || 'Profil';
	return (
		<View style={[styles.row, indent ? { paddingLeft: theme.marginLeft } : null]}>
			<TouchableOpacity
				style={[styles.chip, { backgroundColor: colorFor(currentProfile.id) }]}
				onPress={() => { void quickSwitch(); }}
				onLongPress={manageProfiles}
				accessibilityRole='button'
				accessibilityLabel={`Profil ${name}, wechseln`}
			>
				<View style={styles.dot}><Text style={styles.dotText}>{name.slice(0, 1).toUpperCase()}</Text></View>
				<Text style={[styles.name, { fontFamily: theme.appFontFamily }]} numberOfLines={1}>{name}</Text>
				<Text style={[styles.hint, { fontFamily: theme.appFontFamily }]}> · wechseln</Text>
			</TouchableOpacity>
		</View>
	);
};

const styles = StyleSheet.create({
	row: {
		flexDirection: 'row',
		paddingTop: 6,
		paddingBottom: 8,
	},
	chip: {
		flexDirection: 'row',
		alignItems: 'center',
		borderRadius: 14,
		paddingLeft: 4,
		paddingRight: 10,
		paddingVertical: 3,
		maxWidth: '90%',
	},
	dot: {
		width: 20,
		height: 20,
		borderRadius: 10,
		backgroundColor: '#f2c46b',
		alignItems: 'center',
		justifyContent: 'center',
		marginRight: 6,
	},
	dotText: {
		color: '#1f3a2e',
		fontSize: 11,
		fontWeight: 'bold',
	},
	name: {
		color: '#ffffff',
		fontSize: 14,
		fontWeight: 'bold',
		flexShrink: 1,
	},
	hint: {
		color: '#ffffff',
		opacity: 0.75,
		fontSize: 13,
	},
});

export default ProfileChip;
