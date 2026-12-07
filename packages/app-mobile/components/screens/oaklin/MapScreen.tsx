import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, PermissionsAndroid, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { connect } from 'react-redux';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import Geolocation from '@react-native-community/geolocation';
import Folder from '@joplin/lib/models/Folder';
import Note from '@joplin/lib/models/Note';
import NavService from '@joplin/lib/services/NavService';
import Logger from '@joplin/utils/Logger';
import { NoteEntity } from '@joplin/lib/services/database/types';
import { ThemeAppearance } from '@joplin/lib/themes/type';
import { ScreenHeader } from '../../ScreenHeader';
import { themeStyle } from '../../global-style';
import { AppState } from '../../../utils/types';
import checkPermissions from '../../../utils/checkPermissions';
import { folderIdsInTree } from '../../../utils/oaklin/attachmentModes';
import mapHtml, { MapMarker } from './mapHtml';
import { arrivalRadiusMeters, distanceMeters, formatDistance, nextStop, setKeepScreenOn } from '../../../utils/oaklin/tour';
import { noteAudioResources, playAudioResource } from '../../../utils/oaklin/audioPlayer';
import shim from '@joplin/lib/shim';

const logger = Logger.create('oaklin/MapScreen');

interface Props {
	themeId: number;
	folderId: string;
}

interface TourState {
	active: boolean;
	visited: Set<string>;
	// The stop reached last; shown until the next one is reached
	arrivedId: string|null;
	nextId: string|null;
	nextDistance: number|null;
	autoAudio: boolean;
}

const initialTour: TourState = { active: false, visited: new Set(), arrivedId: null, nextId: null, nextDistance: null, autoAudio: false };

// "Station 3 – …", "3. …", "03 …" → 3, so that tour stops can be joined in order
const stopNumber = (title: string) => {
	const match = title.match(/^\s*(?:station\s*)?(\d+)/i);
	return match ? Number(match[1]) : null;
};

const toMarkers = (notes: NoteEntity[], folderTitles: Map<string, string>) => {
	const markers: MapMarker[] = notes.map(note => ({
		id: note.id,
		title: note.title || '…',
		folder: folderTitles.get(note.parent_id) ?? '',
		lat: Number(note.latitude),
		lon: Number(note.longitude),
		order: stopNumber(note.title ?? ''),
	})).filter(m => Number.isFinite(m.lat) && Number.isFinite(m.lon));
	const allNumbered = markers.length > 1 && markers.every(m => m.order !== null);
	if (allNumbered) markers.sort((a, b) => a.order - b.order);
	return { markers, connect: allNumbered };
};

const MapScreen: React.FC<Props> = props => {
	const theme = themeStyle(props.themeId);
	const webViewRef = useRef(null);
	const watchIdRef = useRef<number|null>(null);
	const [title, setTitle] = useState('Karte');
	const [data, setData] = useState<{ markers: MapMarker[]; connect: boolean }|null>(null);
	const [tour, setTour] = useState<TourState>(initialTour);
	const tourRef = useRef<TourState>(initialTour);
	tourRef.current = tour;
	const dataRef = useRef(data);
	dataRef.current = data;

	useEffect(() => {
		let cancelled = false;
		void (async () => {
			const allNotes = !props.folderId;
			const folder = allNotes ? null : await Folder.load(props.folderId);
			const notes = await Note.geoNotes(allNotes ? null : await folderIdsInTree(props.folderId));
			const folderTitles = new Map((await Folder.all({ fields: ['id', 'title'] })).map(f => [f.id, f.title]));
			if (cancelled) return;
			setTitle(allNotes ? 'Karte: Alle Notizen' : `Karte: ${folder?.title ?? ''}`);
			setData(toMarkers(notes, folderTitles));
		})();
		return () => { cancelled = true; };
	}, [props.folderId]);

	useEffect(() => {
		return () => {
			if (watchIdRef.current !== null) Geolocation.clearWatch(watchIdRef.current);
			setKeepScreenOn(false);
		};
	}, []);

	const playStopAudio = useCallback(async (noteId: string) => {
		const note = await Note.load(noteId);
		if (!note) return false;
		const audio = await noteAudioResources(note.body);
		if (!audio.length) return false;
		try {
			await playAudioResource(audio[0], note.title);
		} catch (error) {
			await shim.showErrorDialog(error.message);
		}
		return true;
	}, []);

	const onPosition = useCallback((latitude: number, longitude: number) => {
		const current = tourRef.current;
		const markers = dataRef.current?.markers ?? [];
		if (!current.active || !markers.length) return;

		const reached = markers.find(m => !current.visited.has(m.id) && distanceMeters(latitude, longitude, m.lat, m.lon) <= arrivalRadiusMeters);
		const visited = new Set(current.visited);
		let arrivedId = current.arrivedId;
		if (reached) {
			visited.add(reached.id);
			arrivedId = reached.id;
			Vibration.vibrate([0, 300, 150, 300]);
			webViewRef.current?.injectJavaScript(`window.oaklinMarkVisited && window.oaklinMarkVisited(${JSON.stringify(reached.id)}); true;`);
			if (current.autoAudio) void playStopAudio(reached.id);
		}
		const next = nextStop(markers, visited, latitude, longitude, !!dataRef.current?.connect);
		setTour({
			...current,
			visited,
			arrivedId,
			nextId: next?.id ?? null,
			nextDistance: next ? distanceMeters(latitude, longitude, next.lat, next.lon) : null,
		});
	}, [playStopAudio]);

	const startLocation = useCallback(async () => {
		const result = await checkPermissions(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
		if (result !== PermissionsAndroid.RESULTS.GRANTED) return false;
		if (watchIdRef.current !== null) Geolocation.clearWatch(watchIdRef.current);
		watchIdRef.current = Geolocation.watchPosition(
			position => {
				const { latitude, longitude, accuracy } = position.coords;
				webViewRef.current?.injectJavaScript(`window.oaklinSetPosition(${latitude}, ${longitude}, ${accuracy || 0}); true;`);
				onPosition(latitude, longitude);
			},
			error => logger.warn('Location error', error),
			{ enableHighAccuracy: true, distanceFilter: 5 },
		);
		return true;
	}, [onPosition]);

	const toggleTour = useCallback(async () => {
		if (tourRef.current.active) {
			setTour(initialTour);
			setKeepScreenOn(false);
			webViewRef.current?.injectJavaScript('window.oaklinResetVisited && window.oaklinResetVisited(); true;');
			return;
		}
		if (!await startLocation()) return;
		setKeepScreenOn(true);
		setTour({ ...initialTour, active: true, visited: new Set() });
	}, [startLocation]);

	const onMessage = useCallback((event: WebViewMessageEvent) => {
		let message: { type: string; id?: string; lat?: number; lon?: number; title?: string };
		try {
			message = JSON.parse(event.nativeEvent.data);
		} catch {
			return;
		}
		if (message.type === 'open' && message.id) {
			void NavService.go('Note', { noteId: message.id });
		} else if (message.type === 'navigate') {
			const label = encodeURIComponent(message.title ?? '');
			void Linking.openURL(`geo:${message.lat},${message.lon}?q=${message.lat},${message.lon}(${label})`);
		} else if (message.type === 'locate') {
			void startLocation();
		}
	}, [startLocation]);

	const html = useMemo(() => data ? mapHtml({
		markers: data.markers,
		connect: data.connect,
		accentColor: theme.selectionAccentColor ?? theme.color4,
		dark: theme.appearance === ThemeAppearance.Dark,
	}) : null, [data, theme]);

	const accentColor = theme.selectionAccentColor ?? theme.color4;
	const styles = useMemo(() => StyleSheet.create({
		root: { flex: 1, backgroundColor: theme.backgroundColor },
		empty: { padding: theme.margin, color: theme.color, fontSize: theme.fontSize, fontFamily: theme.appFontFamily },
		panel: {
			backgroundColor: theme.backgroundColor,
			borderTopLeftRadius: 18,
			borderTopRightRadius: 18,
			paddingHorizontal: 16,
			paddingTop: 12,
			paddingBottom: 14,
			borderTopWidth: theme.oaklinMaterial3 ? 0 : 1,
			borderColor: theme.dividerColor,
		},
		panelTitle: { color: theme.color, fontSize: theme.fontSize + 1, fontWeight: 'bold', fontFamily: theme.appFontFamily },
		panelText: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginTop: 2 },
		row: { flexDirection: 'row', gap: 8, marginTop: 10 },
		primary: { flex: 1, backgroundColor: accentColor, borderRadius: 20, paddingVertical: 10, alignItems: 'center' },
		primaryText: { color: '#ffffff', fontSize: theme.fontSize, fontWeight: 'bold' },
		secondary: { flex: 1, backgroundColor: theme.oddBackgroundColor, borderRadius: 20, paddingVertical: 10, alignItems: 'center' },
		secondaryText: { color: theme.color, fontSize: theme.fontSize },
	}), [theme, accentColor]);

	const markerById = (id: string|null) => data?.markers.find(m => m.id === id) ?? null;
	const stopLabel = (marker: MapMarker|null) => marker ? marker.title : '';

	let panel: React.ReactNode = null;
	if (data && props.folderId && data.markers.length > 1) {
		if (!tour.active) {
			panel = <View style={styles.panel}>
				<Text style={styles.panelTitle}>Rundgang</Text>
				<Text style={styles.panelText}>{`${data.markers.length} Stationen. Oaklin meldet sich, wenn du eine Station erreichst. Der Bildschirm bleibt dabei an.`}</Text>
				<View style={styles.row}>
					<Pressable style={styles.primary} onPress={() => void toggleTour()} accessibilityRole='button'>
						<Text style={styles.primaryText}>Rundgang starten</Text>
					</Pressable>
				</View>
			</View>;
		} else {
			const arrived = markerById(tour.arrivedId);
			const next = markerById(tour.nextId);
			const done = !next && tour.visited.size >= data.markers.length;
			panel = <View style={styles.panel}>
				<Text style={styles.panelTitle} numberOfLines={2}>
					{done ? 'Rundgang geschafft!' : arrived ? `Erreicht: ${stopLabel(arrived)}` : 'Rundgang läuft'}
				</Text>
				<Text style={styles.panelText} numberOfLines={2}>
					{next
						? `Nächste: ${stopLabel(next)}${tour.nextDistance !== null ? ` · ${formatDistance(tour.nextDistance)}` : ''}`
						: done ? `Alle ${data.markers.length} Stationen besucht.` : 'Standort wird ermittelt…'}
					{` · ${tour.visited.size}/${data.markers.length}`}
				</Text>
				<View style={styles.row}>
					{arrived && <Pressable style={styles.primary} onPress={() => void NavService.go('Note', { noteId: arrived.id })} accessibilityRole='button'>
						<Text style={styles.primaryText}>Öffnen</Text>
					</Pressable>}
					{arrived && <Pressable style={styles.secondary} onPress={() => void playStopAudio(arrived.id).then(found => { if (!found) void shim.showMessageBox('Diese Station hat keine Audiodatei.', { buttons: ['OK'] }); })} accessibilityRole='button'>
						<Text style={styles.secondaryText}>Audio</Text>
					</Pressable>}
					{!arrived && next && <Pressable style={styles.primary} onPress={() => void Linking.openURL(`geo:${next.lat},${next.lon}?q=${next.lat},${next.lon}(${encodeURIComponent(next.title)})`)} accessibilityRole='button'>
						<Text style={styles.primaryText}>Navigation</Text>
					</Pressable>}
				</View>
				<View style={styles.row}>
					<Pressable style={styles.secondary} onPress={() => setTour({ ...tour, autoAudio: !tour.autoAudio })} accessibilityRole='switch' accessibilityState={{ checked: tour.autoAudio }}>
						<Text style={styles.secondaryText}>{tour.autoAudio ? '✓ Audio automatisch' : 'Audio automatisch'}</Text>
					</Pressable>
					<Pressable style={styles.secondary} onPress={() => void toggleTour()} accessibilityRole='button'>
						<Text style={styles.secondaryText}>Beenden</Text>
					</Pressable>
				</View>
			</View>;
		}
	}

	let body: React.ReactNode = null;
	if (data && !data.markers.length) {
		body = <Text style={styles.empty}>In diesem Notizbuch hat keine Notiz einen Standort. Den Standort einer Notiz trägst du in ihren Eigenschaften ein (Breiten- und Längengrad).</Text>;
	} else if (html) {
		body = <WebView
			ref={webViewRef}
			source={{ html, baseUrl: 'https://oaklin.app/' }}
			originWhitelist={['*']}
			onMessage={onMessage}
			javaScriptEnabled={true}
			style={{ flex: 1 }}
		/>;
	}

	return (
		<View style={styles.root}>
			<ScreenHeader title={title} showSideMenuButton={false} showSearchButton={false} />
			{body}
			{panel}
		</View>
	);
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	folderId: (state.route as { folderId?: string }).folderId ?? '',
}))(MapScreen);
