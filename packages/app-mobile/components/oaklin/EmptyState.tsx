import * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { themeStyle } from '../global-style';

interface Props {
	themeId: number;
	title: string;
	message: string;
	variant?: 'acorn'|'search';
}

const acornSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 150"><ellipse cx="85" cy="138" rx="70" ry="8" fill="#e6eee7"/><path d="M20 138 C40 120 70 118 85 124 C100 118 130 120 150 138Z" fill="#b9cdb9"/><g transform="translate(85 88)"><path d="M-24 -6 C-24 -26 24 -26 24 -6 L24 -2 L-24 -2Z" fill="#6b4423"/><path d="M-20 -14 L20 -14 M-22 -8 L22 -8" stroke="#8a5a32" stroke-width="2"/><path d="M0 -26 C0 -32 4 -36 8 -37" stroke="#6b4423" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-19 -2 L19 -2 C19 20 10 34 0 37 C-10 34 -19 20 -19 -2Z" fill="#a86a35"/><path d="M-10 4 C-10 16 -6 24 -2 28" stroke="#d9c29a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/></g><g transform="translate(128 60) rotate(25)"><path d="M0 0 C12 -10 22 -4 26 6 C16 14 6 12 0 0Z" fill="#8dae8f"/><path d="M0 0 L22 5" stroke="#46624f" stroke-width="1.5"/></g><g transform="translate(36 70) rotate(-150)"><path d="M0 0 C12 -10 22 -4 26 6 C16 14 6 12 0 0Z" fill="#2f5d43"/></g></svg>';

const searchSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 60"><circle cx="28" cy="26" r="16" fill="none" stroke="#8dae8f" stroke-width="5"/><path d="M40 38 L56 54" stroke="#8dae8f" stroke-width="6" stroke-linecap="round"/><g transform="translate(28 26)"><path d="M-6 -1 C-6 -6 6 -6 6 -1Z" fill="#6b4423"/><path d="M-5 -1 L5 -1 C5 5 2 8 0 9 C-2 8 -5 5 -5 -1Z" fill="#a86a35"/></g></svg>';

// Oaklin: illustrated placeholder for empty note lists and searches without results
const EmptyState: React.FC<Props> = ({ themeId, title, message, variant = 'acorn' }) => {
	const theme = themeStyle(themeId);
	const search = variant === 'search';
	return (
		<View style={styles.container}>
			<SvgXml xml={search ? searchSvg : acornSvg} width={search ? 90 : 170} height={search ? 78 : 150} accessibilityElementsHidden={true} importantForAccessibility='no-hide-descendants'/>
			<Text style={[styles.title, { color: theme.color, fontFamily: theme.appFontFamily }]}>{title}</Text>
			<Text style={[styles.message, { color: theme.colorFaded, fontFamily: theme.appFontFamily }]}>{message}</Text>
		</View>
	);
};

const styles = StyleSheet.create({
	container: {
		alignItems: 'center',
		paddingTop: 56,
		paddingHorizontal: 30,
	},
	title: {
		fontSize: 20,
		fontWeight: 'bold',
		marginTop: 14,
		marginBottom: 6,
		textAlign: 'center',
	},
	message: {
		fontSize: 15,
		lineHeight: 21,
		textAlign: 'center',
	},
});

export default EmptyState;
