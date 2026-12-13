import * as React from 'react';
import { useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { connect } from 'react-redux';
import Setting from '@joplin/lib/models/Setting';
import { themeStyle } from '../global-style';
import { AppState } from '../../utils/types';
import {
	ReadingOptions, readingFontLabels, readingMaxSize, readingMinSize, readingSpacingLabels, readingWidthLabels,
} from '../../utils/oaklin/readingMode';

interface Props {
	themeId: number;
	reading: ReadingOptions;
	viewerFontSize: number;
	onClose: ()=> void;
}

interface Segment {
	label: string;
	selected?: boolean;
	onPress: ()=> void;
}

// Oaklin: font, size, spacing and width of the note viewer ("Aa" in the note header)
const ReadingPanel: React.FC<Props> = ({ themeId, reading, viewerFontSize, onClose }) => {
	const theme = themeStyle(themeId);
	const options = reading ?? {};
	const update = useCallback((changes: Partial<ReadingOptions>) => {
		Setting.setValue('oaklin.reading', { ...(Setting.value('oaklin.reading') ?? {}), ...changes });
	}, []);
	const size = options.size ?? viewerFontSize ?? 16;
	const accent = theme.selectionAccentColor ?? theme.color4;

	const segments = (items: Segment[]) => (
		<View style={[styles.segments, { borderColor: accent }]}>
			{items.map((item, index) => (
				<TouchableOpacity
					key={index}
					style={[styles.segment, item.selected ? { backgroundColor: accent } : null]}
					onPress={item.onPress}
					accessibilityRole='button'
					accessibilityState={{ selected: !!item.selected }}
				>
					<Text style={[styles.segmentText, { color: item.selected ? '#ffffff' : theme.color, fontFamily: theme.appFontFamily }]}>{item.label}</Text>
				</TouchableOpacity>
			))}
		</View>
	);

	const row = (label: string, content: React.ReactNode) => (
		<View style={styles.row}>
			<Text style={[styles.label, { color: theme.color, fontFamily: theme.appFontFamily }]}>{label}</Text>
			{content}
		</View>
	);

	return (
		<View style={[styles.panel, { backgroundColor: theme.oddBackgroundColor, borderColor: theme.dividerColor }]}>
			<View style={styles.header}>
				<Text style={[styles.title, { color: theme.color, fontFamily: theme.appFontFamily }]}>Lesen</Text>
				<TouchableOpacity onPress={() => Setting.setValue('oaklin.reading', {})} accessibilityRole='button'>
					<Text style={[styles.link, { color: theme.urlColor, fontFamily: theme.appFontFamily }]}>Zurücksetzen</Text>
				</TouchableOpacity>
				<TouchableOpacity onPress={onClose} accessibilityRole='button' accessibilityLabel='Schließen' style={styles.close}>
					<Text style={[styles.closeText, { color: theme.color }]}>✕</Text>
				</TouchableOpacity>
			</View>
			{row('Schrift', segments((Object.keys(readingFontLabels) as (keyof typeof readingFontLabels)[]).map(font => ({
				label: readingFontLabels[font], selected: options.font === font, onPress: () => update({ font }),
			}))))}
			{row('Größe', segments([
				{ label: 'A−', onPress: () => update({ size: Math.max(readingMinSize, size - 1) }) },
				{ label: `${size}`, selected: !!options.size, onPress: () => update({ size: undefined }) },
				{ label: 'A+', onPress: () => update({ size: Math.min(readingMaxSize, size + 1) }) },
			]))}
			{row('Zeilenabstand', segments((Object.keys(readingSpacingLabels) as (keyof typeof readingSpacingLabels)[]).map(spacing => ({
				label: readingSpacingLabels[spacing], selected: options.spacing === spacing, onPress: () => update({ spacing }),
			}))))}
			{row('Textbreite', segments((Object.keys(readingWidthLabels) as (keyof typeof readingWidthLabels)[]).map(width => ({
				label: readingWidthLabels[width], selected: options.width === width, onPress: () => update({ width }),
			}))))}
			<Text style={[styles.note, { color: theme.colorFaded, fontFamily: theme.appFontFamily }]}>Gilt nur beim Lesen. Der Editor bleibt, wie er ist.</Text>
		</View>
	);
};

const styles = StyleSheet.create({
	panel: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 0,
		borderTopLeftRadius: 18,
		borderTopRightRadius: 18,
		borderTopWidth: 1,
		paddingHorizontal: 18,
		paddingTop: 10,
		paddingBottom: 18,
		elevation: 12,
		shadowColor: '#000000',
		shadowOpacity: 0.15,
		shadowRadius: 8,
	},
	header: {
		flexDirection: 'row',
		alignItems: 'center',
		marginBottom: 4,
	},
	title: {
		fontSize: 16,
		fontWeight: 'bold',
		flex: 1,
	},
	link: {
		fontSize: 14,
		marginRight: 14,
	},
	close: {
		padding: 4,
	},
	closeText: {
		fontSize: 18,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		marginVertical: 6,
	},
	label: {
		fontSize: 15,
	},
	segments: {
		flexDirection: 'row',
		borderWidth: 1,
		borderRadius: 16,
		overflow: 'hidden',
	},
	segment: {
		paddingHorizontal: 12,
		paddingVertical: 5,
	},
	segmentText: {
		fontSize: 14,
	},
	note: {
		fontSize: 12,
		marginTop: 6,
	},
});

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	reading: state.settings['oaklin.reading'],
	viewerFontSize: state.settings['style.viewer.fontSize'],
}))(ReadingPanel);
