import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { connect } from 'react-redux';
import { NoteEntity } from '@joplin/lib/services/database/types';
import { ParsedTemplate, TemplateVariable } from '@joplin/lib/services/oaklin/templateRenderer';
import shim from '@joplin/lib/shim';
import Logger from '@joplin/utils/Logger';
import { themeStyle } from '../global-style';
import { AppState } from '../../utils/types';
import plainTextExcerpt from '../../utils/oaklin/plainTextExcerpt';
import {
	closeTemplatePicker, createNoteFromTemplate, defaultValue, loadTemplates, onTemplatePickerChanged,
	parseTemplate, templatePickerState, TemplateValues,
} from '../../utils/oaklin/noteTemplates';

const logger = Logger.create('oaklin/TemplatePicker');

interface Props {
	themeId: number;
	folderId: string|null;
}

const TemplatePicker: React.FC<Props> = props => {
	const [state, setState] = useState(templatePickerState());
	const [templates, setTemplates] = useState<NoteEntity[]|null>(null);
	const [selected, setSelected] = useState<{ note: NoteEntity; parsed: ParsedTemplate }|null>(null);
	const [values, setValues] = useState<TemplateValues>({});
	const [busy, setBusy] = useState(false);

	useEffect(() => onTemplatePickerChanged(() => setState(templatePickerState())), []);

	useEffect(() => {
		if (!state.open) return;
		setTemplates(null);
		setSelected(null);
		void loadTemplates().then(setTemplates);
	}, [state.open]);

	const theme = themeStyle(props.themeId);
	const accentColor = theme.selectionAccentColor ?? theme.color4;

	const styles = useMemo(() => StyleSheet.create({
		backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 },
		card: { backgroundColor: theme.backgroundColor, borderRadius: 20, overflow: 'hidden', maxWidth: 560, width: '100%', alignSelf: 'center', maxHeight: '90%' },
		header: { padding: 16, paddingBottom: 8 },
		title: { color: theme.color, fontSize: theme.fontSize + 4, fontWeight: 'bold', fontFamily: theme.appFontFamily },
		subtitle: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginTop: 2 },
		list: { paddingHorizontal: 12 },
		item: { padding: 12, borderRadius: 14, backgroundColor: theme.oddBackgroundColor, marginBottom: 8 },
		itemTitle: { color: theme.color, fontSize: theme.fontSize, fontWeight: 'bold', fontFamily: theme.appFontFamily },
		itemText: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginTop: 2 },
		empty: { color: theme.color, fontSize: theme.fontSize, padding: 16 },
		label: { color: theme.color, fontSize: theme.fontSize, marginBottom: 4, marginTop: 8 },
		input: {
			borderWidth: 1, borderColor: theme.dividerColor, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8,
			color: theme.color, fontSize: theme.fontSize, backgroundColor: theme.oddBackgroundColor,
		},
		chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
		chip: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7, borderWidth: 1, borderColor: theme.dividerColor },
		chipSelected: { backgroundColor: accentColor, borderColor: accentColor },
		chipText: { color: theme.color, fontSize: theme.fontSize },
		chipTextSelected: { color: '#ffffff', fontSize: theme.fontSize },
		switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
		footer: { flexDirection: 'row', gap: 8, padding: 16 },
		primary: { flex: 1, backgroundColor: accentColor, borderRadius: 22, paddingVertical: 11, alignItems: 'center' },
		primaryText: { color: '#ffffff', fontSize: theme.fontSize, fontWeight: 'bold' },
		secondary: { flex: 1, backgroundColor: theme.oddBackgroundColor, borderRadius: 22, paddingVertical: 11, alignItems: 'center' },
		secondaryText: { color: theme.color, fontSize: theme.fontSize },
	}), [theme, accentColor]);

	if (!state.open) return null;

	const create = async (note: NoteEntity, parsed: ParsedTemplate, finalValues: TemplateValues) => {
		setBusy(true);
		try {
			await createNoteFromTemplate(note, parsed, finalValues, state.folderId ?? props.folderId);
			closeTemplatePicker();
		} catch (error) {
			logger.error('Could not create note from template', error);
			await shim.showErrorDialog(`Die Notiz konnte nicht angelegt werden: ${error.message}`);
		} finally {
			setBusy(false);
		}
	};

	const choose = (note: NoteEntity) => {
		const parsed = parseTemplate(note.body ?? '');
		if (!parsed.variables.length) {
			void create(note, parsed, {});
			return;
		}
		const initial: TemplateValues = {};
		for (const variable of parsed.variables) {
			initial[variable.name] = variable.type === 'dropdown' ? (variable.options[0] ?? '') : defaultValue(variable.type);
		}
		setValues(initial);
		setSelected({ note, parsed });
	};

	const setValue = (name: string, value: string|number|boolean) => setValues(v => ({ ...v, [name]: value }));

	const renderVariable = (variable: TemplateVariable) => {
		const value = values[variable.name];
		if (variable.type === 'boolean') {
			return <View style={styles.switchRow} key={variable.name}>
				<Text style={styles.label}>{variable.label}</Text>
				<Switch value={!!value} onValueChange={v => setValue(variable.name, v)} />
			</View>;
		}
		if (variable.type === 'dropdown') {
			return <View key={variable.name}>
				<Text style={styles.label}>{variable.label}</Text>
				<View style={styles.chips}>
					{variable.options.map(option => {
						const active = value === option;
						return <Pressable key={option} style={[styles.chip, active && styles.chipSelected]} onPress={() => setValue(variable.name, option)}>
							<Text style={active ? styles.chipTextSelected : styles.chipText}>{option}</Text>
						</Pressable>;
					})}
				</View>
			</View>;
		}
		return <View key={variable.name}>
			<Text style={styles.label}>{variable.label}</Text>
			<TextInput
				style={styles.input}
				value={String(value ?? '')}
				onChangeText={text => setValue(variable.name, variable.type === 'number' ? (text === '' ? '' : Number(text.replace(',', '.')) || 0) : text)}
				keyboardType={variable.type === 'number' ? 'numeric' : 'default'}
				placeholderTextColor={theme.colorFaded}
			/>
		</View>;
	};

	let content: React.ReactNode;
	if (selected) {
		content = <>
			<View style={styles.header}>
				<Text style={styles.title} numberOfLines={2}>{selected.note.title}</Text>
				<Text style={styles.subtitle}>Felder ausfüllen</Text>
			</View>
			<ScrollView style={styles.list} keyboardShouldPersistTaps='handled'>
				{selected.parsed.variables.map(renderVariable)}
			</ScrollView>
			<View style={styles.footer}>
				<Pressable style={styles.secondary} onPress={() => setSelected(null)} disabled={busy}>
					<Text style={styles.secondaryText}>Zurück</Text>
				</Pressable>
				<Pressable style={[styles.primary, busy && { opacity: 0.5 }]} onPress={() => void create(selected.note, selected.parsed, values)} disabled={busy}>
					<Text style={styles.primaryText}>Anlegen</Text>
				</Pressable>
			</View>
		</>;
	} else {
		let list: React.ReactNode = <Text style={styles.empty}>Vorlagen werden geladen…</Text>;
		if (templates && !templates.length) {
			list = <Text style={styles.empty}>Keine Vorlagen gefunden. Vorlagen sind Notizen mit dem Schlagwort „template“ oder Notizen in einem Notizbuch „Templates“ bzw. „Vorlagen“ – wie beim Templates-Plugin am Desktop.</Text>;
		} else if (templates) {
			list = templates.map(note => {
				const parsed = parseTemplate(note.body ?? '');
				return <Pressable key={note.id} style={styles.item} onPress={() => choose(note)} disabled={busy}>
					<Text style={styles.itemTitle} numberOfLines={1}>{note.title || 'Ohne Titel'}</Text>
					<Text style={styles.itemText} numberOfLines={2}>{plainTextExcerpt(parsed.content)}</Text>
				</Pressable>;
			});
		}
		content = <>
			<View style={styles.header}>
				<Text style={styles.title}>Neu aus Vorlage</Text>
			</View>
			<ScrollView style={styles.list}>{list}</ScrollView>
			<View style={styles.footer}>
				<Pressable style={styles.secondary} onPress={closeTemplatePicker}>
					<Text style={styles.secondaryText}>Abbrechen</Text>
				</Pressable>
			</View>
		</>;
	}

	return (
		<Modal transparent animationType='fade' visible onRequestClose={closeTemplatePicker}>
			<KeyboardAvoidingView behavior='height' style={styles.backdrop}>
				<View style={styles.card}>{content}</View>
			</KeyboardAvoidingView>
		</Modal>
	);
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	folderId: state.notesParentType === 'Folder' ? state.selectedFolderId : null,
}))(TemplatePicker);
