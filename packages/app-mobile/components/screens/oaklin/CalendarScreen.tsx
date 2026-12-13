import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { connect } from 'react-redux';
import { Dispatch } from 'redux';
import Note from '@joplin/lib/models/Note';
import { FolderEntity, NoteEntity } from '@joplin/lib/services/database/types';
import { ScreenHeader } from '../../ScreenHeader';
import { themeStyle } from '../../global-style';
import { AppState } from '../../../utils/types';
import { useFolderColors } from '../../../utils/oaklin/folderColors';
import { activateSequence } from '../../../utils/oaklin/noteSequence';

interface Props {
	themeId: number;
	folders: FolderEntity[];
	dispatch: Dispatch;
}

type CalendarNote = NoteEntity & { oaklin_time: number };
type Field = 'user_created_time'|'user_updated_time';

const monthNames = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const dayNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const weekdayNames = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
const twoDigits = (n: number) => `${n}`.padStart(2, '0');

// Oaklin: notes by the day they were created or last changed
const CalendarScreen: React.FC<Props> = ({ themeId, folders, dispatch }) => {
	const theme = themeStyle(themeId);
	const today = useMemo(() => new Date(), []);
	const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
	const [selected, setSelected] = useState(today);
	const [field, setField] = useState<Field>('user_created_time');
	const [notes, setNotes] = useState<CalendarNote[]>([]);
	const folderColors = useFolderColors(folders);
	const folderTitles = useMemo(() => new Map(folders.map(folder => [folder.id, folder.title])), [folders]);

	useEffect(() => {
		let cancelled = false;
		const from = new Date(month.getFullYear(), month.getMonth(), 1).getTime();
		const to = new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime();
		void Note.oaklinNotesInRange(field, from, to).then(result => {
			if (!cancelled) setNotes(result);
		});
		return () => {
			cancelled = true;
		};
	}, [month, field]);

	const byDay = useMemo(() => {
		const map = new Map<string, CalendarNote[]>();
		for (const note of notes) {
			const key = dayKey(new Date(note.oaklin_time));
			if (!map.has(key)) map.set(key, []);
			map.get(key).push(note);
		}
		return map;
	}, [notes]);

	const cells = useMemo(() => {
		const first = new Date(month.getFullYear(), month.getMonth(), 1);
		const offset = (first.getDay() + 6) % 7;
		const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
		const count = Math.ceil((offset + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7;
		return Array.from({ length: count }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
	}, [month]);

	const changeMonth = (delta: number) => {
		const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
		setMonth(next);
		setSelected(next.getMonth() === today.getMonth() && next.getFullYear() === today.getFullYear() ? today : next);
	};

	const accent = theme.selectionAccentColor ?? theme.color4;
	const font = { fontFamily: theme.appFontFamily };
	const dayNotes = byDay.get(dayKey(selected)) ?? [];

	return (
		<View style={{ flex: 1, backgroundColor: theme.backgroundColor }}>
			<ScreenHeader title='Kalender' showSideMenuButton={false} showSearchButton={false} />
			<ScrollView contentContainerStyle={styles.content}>
				<View style={styles.monthRow}>
					<TouchableOpacity onPress={() => changeMonth(-1)} style={styles.navButton} accessibilityLabel='Vorheriger Monat'><Text style={[styles.nav, { color: theme.color }]}>‹</Text></TouchableOpacity>
					<Text style={[styles.monthTitle, font, { color: theme.color }]}>{monthNames[month.getMonth()]} {month.getFullYear()}</Text>
					<TouchableOpacity onPress={() => changeMonth(1)} style={styles.navButton} accessibilityLabel='Nächster Monat'><Text style={[styles.nav, { color: theme.color }]}>›</Text></TouchableOpacity>
				</View>
				<View style={[styles.toggle, { borderColor: accent }]}>
					{(['user_created_time', 'user_updated_time'] as Field[]).map(option => (
						<TouchableOpacity key={option} onPress={() => setField(option)} style={[styles.toggleItem, field === option ? { backgroundColor: accent } : null]}>
							<Text style={[styles.toggleText, font, { color: field === option ? '#ffffff' : theme.color }]}>{option === 'user_created_time' ? 'erstellt' : 'geändert'}</Text>
						</TouchableOpacity>
					))}
				</View>
				<View style={styles.grid}>
					{dayNames.map(name => <Text key={name} style={[styles.dayName, font, { color: theme.colorFaded }]}>{name}</Text>)}
					{cells.map(date => {
						const inMonth = date.getMonth() === month.getMonth();
						const isToday = sameDay(date, today);
						const isSelected = sameDay(date, selected);
						const dots = inMonth ? (byDay.get(dayKey(date)) ?? []).slice(0, 3).map(note => folderColors[note.parent_id] ?? accent) : [];
						return (
							<TouchableOpacity
								key={dayKey(date)}
								style={[styles.day, isToday ? { backgroundColor: accent } : null, isSelected && !isToday ? { borderColor: accent, borderWidth: 2 } : null]}
								onPress={() => inMonth && setSelected(date)}
								disabled={!inMonth}
								accessibilityLabel={`${date.getDate()}. ${monthNames[date.getMonth()]}`}
							>
								<Text style={[styles.dayNumber, font, { color: isToday ? '#ffffff' : inMonth ? theme.color : theme.dividerColor, fontWeight: isToday ? 'bold' : 'normal' }]}>{date.getDate()}</Text>
								<View style={styles.dots}>{dots.map((color, i) => <View key={i} style={[styles.dot, { backgroundColor: isToday ? '#ffffff' : color }]}/>)}</View>
							</TouchableOpacity>
						);
					})}
				</View>
				<Text style={[styles.selectedTitle, font, { color: theme.color }]}>{weekdayNames[selected.getDay()]}, {selected.getDate()}. {monthNames[selected.getMonth()]}</Text>
				{!dayNotes.length && <Text style={[styles.none, font, { color: theme.colorFaded }]}>An diesem Tag wurde keine Notiz {field === 'user_created_time' ? 'erstellt' : 'geändert'}.</Text>}
				{dayNotes.map(note => {
					const time = new Date(note.oaklin_time);
					return (
						<TouchableOpacity
							key={note.id}
							style={[styles.card, { borderColor: theme.dividerColor, borderLeftColor: folderColors[note.parent_id] ?? accent, backgroundColor: theme.backgroundColor }]}
							onPress={() => {
								activateSequence('other', dayNotes.map(n => n.id));
								dispatch({ type: 'NAV_GO', routeName: 'Note', noteId: note.id });
							}}
						>
							<Text style={[styles.cardTitle, font, { color: theme.color }]} numberOfLines={2}>{note.is_todo ? (note.todo_completed ? '☑ ' : '☐ ') : ''}{note.title || 'Ohne Titel'}</Text>
							<Text style={[styles.cardMeta, font, { color: theme.colorFaded }]}>{folderTitles.get(note.parent_id) ?? ''} · {twoDigits(time.getHours())}:{twoDigits(time.getMinutes())}</Text>
						</TouchableOpacity>
					);
				})}
			</ScrollView>
		</View>
	);
};

const styles = StyleSheet.create({
	content: {
		padding: 10,
		paddingBottom: 40,
	},
	monthRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	navButton: {
		paddingHorizontal: 14,
		paddingVertical: 4,
	},
	nav: {
		fontSize: 26,
	},
	monthTitle: {
		fontSize: 19,
		fontWeight: 'bold',
	},
	toggle: {
		flexDirection: 'row',
		alignSelf: 'center',
		borderWidth: 1,
		borderRadius: 16,
		overflow: 'hidden',
		marginVertical: 8,
	},
	toggleItem: {
		paddingHorizontal: 14,
		paddingVertical: 4,
	},
	toggleText: {
		fontSize: 14,
	},
	grid: {
		flexDirection: 'row',
		flexWrap: 'wrap',
	},
	dayName: {
		width: `${100 / 7}%`,
		textAlign: 'center',
		fontSize: 12,
		paddingBottom: 4,
	},
	day: {
		width: `${100 / 7}%`,
		height: 50,
		borderRadius: 10,
		alignItems: 'center',
		paddingTop: 5,
	},
	dayNumber: {
		fontSize: 15,
	},
	dots: {
		flexDirection: 'row',
		marginTop: 4,
	},
	dot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		marginHorizontal: 1.5,
	},
	selectedTitle: {
		fontSize: 16,
		fontWeight: 'bold',
		marginTop: 12,
		marginBottom: 4,
		paddingHorizontal: 2,
	},
	none: {
		fontSize: 14,
		paddingHorizontal: 2,
		paddingVertical: 6,
	},
	card: {
		borderWidth: 1,
		borderLeftWidth: 6,
		borderRadius: 12,
		paddingHorizontal: 12,
		paddingVertical: 9,
		marginTop: 8,
	},
	cardTitle: {
		fontSize: 16,
		fontWeight: 'bold',
	},
	cardMeta: {
		fontSize: 12,
		marginTop: 3,
	},
});

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	folders: state.folders,
}))(CalendarScreen);
