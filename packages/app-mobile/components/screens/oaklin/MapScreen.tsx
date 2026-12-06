import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, PermissionsAndroid, StyleSheet, Text, View } from 'react-native';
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

const logger = Logger.create('oaklin/MapScreen');

interface Props {
	themeId: number;
	folderId: string;
}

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
	const webViewRef = useRef<WebView>(null);
	const watchIdRef = useRef<number|null>(null);
	const [title, setTitle] = useState('Karte');
	const [data, setData] = useState<{ markers: MapMarker[]; connect: boolean }|null>(null);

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
		};
	}, []);

	const startLocation = useCallback(async () => {
		const result = await checkPermissions(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
		if (result !== PermissionsAndroid.RESULTS.GRANTED) return;
		if (watchIdRef.current !== null) Geolocation.clearWatch(watchIdRef.current);
		watchIdRef.current = Geolocation.watchPosition(
			position => {
				const { latitude, longitude, accuracy } = position.coords;
				webViewRef.current?.injectJavaScript(`window.oaklinSetPosition(${latitude}, ${longitude}, ${accuracy || 0}); true;`);
			},
			error => logger.warn('Location error', error),
			{ enableHighAccuracy: true, distanceFilter: 5 },
		);
	}, []);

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

	const styles = useMemo(() => StyleSheet.create({
		root: { flex: 1, backgroundColor: theme.backgroundColor },
		empty: { padding: theme.margin, color: theme.color, fontSize: theme.fontSize, fontFamily: theme.appFontFamily },
	}), [theme]);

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
		</View>
	);
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	folderId: (state.route as { folderId?: string }).folderId ?? '',
}))(MapScreen);
