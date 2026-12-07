import * as React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { connect } from 'react-redux';
import Setting from '@joplin/lib/models/Setting';
import BaseItem from '@joplin/lib/models/BaseItem';
import Resource from '@joplin/lib/models/Resource';
import Note from '@joplin/lib/models/Note';
import Folder from '@joplin/lib/models/Folder';
import shim from '@joplin/lib/shim';
import Logger from '@joplin/utils/Logger';
import { ScreenHeader } from '../../ScreenHeader';
import { themeStyle } from '../../global-style';
import { AppState } from '../../../utils/types';
import { cleanUpAttachments } from '../../../utils/oaklin/attachmentModes';

const logger = Logger.create('oaklin/StorageScreen');

interface Props {
	themeId: number;
}

interface Stats {
	database: number;
	resourcesOnDisk: number;
	cache: number;
	temp: number;
	attachmentsTotal: number;
	attachmentsDownloaded: number;
	notes: number;
	folders: number;
}

const formatBytes = (bytes: number) => {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
	return `${(bytes / 1024 / 1024 / 1024).toFixed(2).replace('.', ',')} GB`;
};

const directorySize = async (path: string) => {
	try {
		if (!path || !await shim.fsDriver().exists(path)) return 0;
		const entries = await shim.fsDriver().readDirStats(path, { recursive: true });
		return entries.reduce((sum, entry) => sum + (entry.isDirectory() ? 0 : (entry.size || 0)), 0);
	} catch (error) {
		logger.warn(`Could not measure ${path}`, error);
		return 0;
	}
};

const loadStats = async (): Promise<Stats> => {
	const attachments = await Resource.oaklinLocalStats();
	return {
		database: await BaseItem.oaklinDatabaseSize(),
		resourcesOnDisk: await directorySize(Setting.value('resourceDir')),
		cache: await directorySize(Setting.value('cacheDir')),
		temp: await directorySize(Setting.value('tempDir')),
		attachmentsTotal: attachments.total,
		attachmentsDownloaded: attachments.downloaded,
		notes: (await Note.all({ fields: ['id'] })).length,
		folders: (await Folder.all({ fields: ['id'] })).length,
	};
};

const StorageScreen: React.FC<Props> = props => {
	const theme = themeStyle(props.themeId);
	const [stats, setStats] = useState<Stats|null>(null);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState('');

	const refresh = useCallback(async () => {
		setStats(null);
		setStats(await loadStats());
	}, []);

	useEffect(() => { void refresh(); }, [refresh]);

	const runAction = useCallback(async (action: ()=> Promise<string>) => {
		setBusy(true);
		try {
			setMessage(await action());
		} catch (error) {
			setMessage(`Fehler: ${error.message}`);
		} finally {
			setBusy(false);
			void refresh();
		}
	}, [refresh]);

	const cleanUp = () => runAction(async () => {
		const count = await cleanUpAttachments(null, false);
		return count
			? `${count} Anhänge vom Gerät entfernt. Sie bleiben auf dem Server und werden bei Bedarf wieder geladen.`
			: 'Nichts zu entfernen. Aufgeräumt werden nur Notizbücher mit „Beim Öffnen laden“ oder „Nur auf Tipp laden“, deren Notizen 7 Tage nicht geöffnet wurden.';
	});

	const clearCache = () => runAction(async () => {
		const cacheDir = Setting.value('cacheDir');
		const thumbnails = `${cacheDir}/oaklin-pdf-thumbnails`;
		if (await shim.fsDriver().exists(thumbnails)) await shim.fsDriver().remove(thumbnails);
		const tempDir = Setting.value('tempDir');
		if (tempDir && await shim.fsDriver().exists(tempDir)) {
			for (const entry of await shim.fsDriver().readDirStats(tempDir)) {
				await shim.fsDriver().remove(`${tempDir}/${entry.path}`);
			}
		}
		return 'Vorschaubilder und temporäre Dateien gelöscht. PDF-Vorschauen werden bei Bedarf neu erstellt.';
	});

	const styles = useMemo(() => StyleSheet.create({
		root: { flex: 1, backgroundColor: theme.backgroundColor },
		content: { padding: theme.margin, paddingBottom: 48 },
		card: {
			backgroundColor: theme.oddBackgroundColor,
			borderRadius: theme.oaklinMaterial3 ? 16 : 4,
			padding: theme.margin,
			marginBottom: theme.margin,
		},
		total: { color: theme.color, fontSize: 28, fontWeight: 'bold', fontFamily: theme.appFontFamily },
		totalLabel: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginBottom: 4 },
		row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
		label: { color: theme.color, fontSize: theme.fontSize, fontFamily: theme.appFontFamily, flexShrink: 1 },
		value: { color: theme.color, fontSize: theme.fontSize, fontWeight: 'bold', marginLeft: 12 },
		hint: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginTop: 4 },
		button: {
			backgroundColor: theme.selectionAccentColor ?? theme.backgroundColor2,
			borderRadius: 22,
			paddingVertical: 12,
			alignItems: 'center',
			marginBottom: 10,
			opacity: busy ? 0.5 : 1,
		},
		buttonText: { color: theme.color2, fontSize: theme.fontSize, fontWeight: 'bold' },
		message: { color: theme.color, fontSize: theme.fontSize, marginBottom: theme.margin },
	}), [theme, busy]);

	const row = (label: string, value: string) => (
		<View style={styles.row} key={label}>
			<Text style={styles.label}>{label}</Text>
			<Text style={styles.value}>{value}</Text>
		</View>
	);

	let body: React.ReactNode = <Text style={styles.label}>Wird berechnet…</Text>;
	if (stats) {
		const total = stats.database + stats.resourcesOnDisk + stats.cache + stats.temp;
		body = <>
			<View style={styles.card}>
				<Text style={styles.totalLabel}>Aktuelles Profil belegt</Text>
				<Text style={styles.total}>{formatBytes(total)}</Text>
				<Text style={styles.hint}>Weitere Profile belegen eigenen Platz. Zum Vergleich wechselst du das Profil und öffnest diese Seite erneut.</Text>
			</View>
			<View style={styles.card}>
				{row('Datenbank (Notizen, Notizbücher, Einstellungen)', formatBytes(stats.database))}
				{row('Anhänge', formatBytes(stats.resourcesOnDisk))}
				{row('Cache (u. a. PDF-Vorschauen)', formatBytes(stats.cache))}
				{row('Temporäre Dateien', formatBytes(stats.temp))}
			</View>
			<View style={styles.card}>
				{row('Notizen', String(stats.notes))}
				{row('Notizbücher', String(stats.folders))}
				{row('Anhänge auf dem Gerät', `${stats.attachmentsDownloaded} von ${stats.attachmentsTotal}`)}
			</View>
			{!!message && <Text style={styles.message}>{message}</Text>}
			<Pressable style={styles.button} disabled={busy} onPress={() => void cleanUp()} accessibilityRole='button'>
				<Text style={styles.buttonText}>Anhänge jetzt aufräumen</Text>
			</Pressable>
			<Pressable style={styles.button} disabled={busy} onPress={() => void clearCache()} accessibilityRole='button'>
				<Text style={styles.buttonText}>Cache leeren</Text>
			</Pressable>
			<Text style={styles.hint}>Welche Notizbücher aufgeräumt werden, legst du pro Notizbuch fest: Notizbuch gedrückt halten → „Anhänge“.</Text>
		</>;
	}

	return (
		<View style={styles.root}>
			<ScreenHeader title='Speicher' showSideMenuButton={false} showSearchButton={false} />
			<ScrollView contentContainerStyle={styles.content}>{body}</ScrollView>
		</View>
	);
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
}))(StorageScreen);
