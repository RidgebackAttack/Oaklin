import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, PermissionsAndroid, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { connect } from 'react-redux';
import Geolocation from '@react-native-community/geolocation';
import Note from '@joplin/lib/models/Note';
import Logger from '@joplin/utils/Logger';
import { themeStyle } from '../global-style';
import { AppState } from '../../utils/types';
import checkPermissions from '../../utils/checkPermissions';
import { closeLocationEditor, currentLocationEditor, LocationEditorRequest, onLocationEditorChanged, parseCoordinates } from '../../utils/oaklin/locationEditor';

const logger = Logger.create('oaklin/LocationEditor');

interface Props {
	themeId: number;
}

interface Position {
	lat: number;
	lon: number;
}

const editorHtml = (initial: Position|null, accentColor: string) => `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
<style>
	html, body, #map { height: 100%; margin: 0; background: #e4ebe1; }
	.pin { width: 20px; height: 20px; border-radius: 50%; background: ${accentColor}; border: 3px solid #fff; box-shadow: 0 1px 5px rgba(0,0,0,.45); }
	.error { padding: 12px; font: 14px sans-serif; color: #1c2a22; }
</style>
</head><body><div id="map"></div>
<script>
(function() {
	var post = function(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };
	if (!window.L) {
		document.body.innerHTML = '<div class="error">Keine Internetverbindung – die Karte kann nicht geladen werden. Koordinaten lassen sich unten trotzdem eintragen.</div>';
		return;
	}
	var initial = ${initial ? JSON.stringify([initial.lat, initial.lon]) : 'null'};
	var map = L.map('map', { zoomControl: false }).setView(initial || [51.2, 10.4], initial ? 16 : 6);
	L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
	var icon = L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [26, 26], iconAnchor: [13, 13] });
	var marker = null;
	var place = function(latLng, report) {
		if (!marker) {
			marker = L.marker(latLng, { icon: icon, draggable: true }).addTo(map);
			marker.on('dragend', function() {
				var p = marker.getLatLng();
				post({ type: 'position', lat: p.lat, lon: p.lng });
			});
		} else {
			marker.setLatLng(latLng);
		}
		if (report) post({ type: 'position', lat: latLng.lat !== undefined ? latLng.lat : latLng[0], lon: latLng.lng !== undefined ? latLng.lng : latLng[1] });
	};
	if (initial) place(initial, false);
	map.on('click', function(event) { place(event.latlng, true); });
	window.oaklinSetPosition = function(lat, lon, zoom) {
		place([lat, lon], false);
		map.setView([lat, lon], Math.max(map.getZoom(), zoom || 16));
	};
})();
</script></body></html>`;

const LocationEditor: React.FC<Props> = props => {
	const [request, setRequest] = useState<LocationEditorRequest|null>(currentLocationEditor());
	const [position, setPosition] = useState<Position|null>(null);
	const [text, setText] = useState('');
	const [sameLocationIds, setSameLocationIds] = useState<string[]>([]);
	const [status, setStatus] = useState('');
	const webViewRef = useRef(null);

	useEffect(() => onLocationEditorChanged(setRequest), []);

	useEffect(() => {
		const initial = request?.initial ?? null;
		setPosition(initial);
		setText(initial ? `${initial.lat.toFixed(6)}, ${initial.lon.toFixed(6)}` : '');
		setStatus('');
		setSameLocationIds([]);
		if (!request || !initial) return;
		void Note.oaklinIdsAtLocation(initial.lat, initial.lon).then(ids => {
			setSameLocationIds(ids.filter(id => id !== request.noteId));
		});
	}, [request]);

	const theme = themeStyle(props.themeId);
	const accentColor = theme.selectionAccentColor ?? theme.color4;

	const html = useMemo(() => request ? editorHtml(request.initial, accentColor) : '', [request, accentColor]);

	const updatePosition = useCallback((lat: number, lon: number, moveMap: boolean) => {
		setPosition({ lat, lon });
		setText(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
		if (moveMap) webViewRef.current?.injectJavaScript(`window.oaklinSetPosition && window.oaklinSetPosition(${lat}, ${lon}, 16); true;`);
	}, []);

	const onMessage = useCallback((event: WebViewMessageEvent) => {
		try {
			const message = JSON.parse(event.nativeEvent.data);
			if (message.type === 'position') updatePosition(message.lat, message.lon, false);
		} catch (error) {
			logger.warn('Invalid message', error);
		}
	}, [updatePosition]);

	const locateMe = useCallback(async () => {
		const result = await checkPermissions(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
		if (result !== PermissionsAndroid.RESULTS.GRANTED) {
			setStatus('Ohne Freigabe für den Standort geht das nicht.');
			return;
		}
		setStatus('Standort wird ermittelt…');
		Geolocation.getCurrentPosition(
			data => {
				const { latitude, longitude, accuracy } = data.coords;
				updatePosition(latitude, longitude, true);
				setStatus(`Genauigkeit etwa ${Math.round(accuracy)} m`);
			},
			error => setStatus(`Standort nicht ermittelbar: ${error.message}`),
			{ enableHighAccuracy: true, timeout: 20000 },
		);
	}, [updatePosition]);

	const onTextChange = useCallback((value: string) => {
		setText(value);
		const parsed = parseCoordinates(value);
		if (parsed) {
			setPosition(parsed);
			webViewRef.current?.injectJavaScript(`window.oaklinSetPosition && window.oaklinSetPosition(${parsed.lat}, ${parsed.lon}, 16); true;`);
		}
	}, []);

	const removeAtSameLocation = useCallback(async () => {
		if (!request) return;
		setStatus('Wird entfernt…');
		for (const id of sameLocationIds) {
			await Note.oaklinSetLocation(id, 0, 0);
		}
		request.onRemove();
		closeLocationEditor();
	}, [request, sameLocationIds]);

	const styles = useMemo(() => StyleSheet.create({
		backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 },
		card: { backgroundColor: theme.backgroundColor, borderRadius: 20, overflow: 'hidden', maxWidth: 560, width: '100%', alignSelf: 'center', maxHeight: '95%' },
		map: { height: 300, backgroundColor: theme.oddBackgroundColor },
		body: { padding: 16 },
		title: { color: theme.color, fontSize: theme.fontSize + 2, fontWeight: 'bold', fontFamily: theme.appFontFamily, marginBottom: 4 },
		notice: { color: theme.color, fontSize: theme.fontSizeSmaller, marginBottom: 8 },
		hint: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginBottom: 8 },
		input: {
			borderWidth: 1, borderColor: theme.dividerColor, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8,
			color: theme.color, fontSize: theme.fontSize, marginBottom: 8, backgroundColor: theme.oddBackgroundColor,
		},
		status: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginBottom: 8 },
		primary: { backgroundColor: accentColor, borderRadius: 22, paddingVertical: 11, alignItems: 'center', marginBottom: 8 },
		primaryText: { color: '#ffffff', fontSize: theme.fontSize, fontWeight: 'bold' },
		row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
		secondary: { flex: 1, backgroundColor: theme.oddBackgroundColor, borderRadius: 22, paddingVertical: 10, alignItems: 'center' },
		secondaryText: { color: theme.color, fontSize: theme.fontSize },
		warningBox: { backgroundColor: theme.oddBackgroundColor, borderRadius: 12, padding: 10, marginBottom: 8 },
	}), [theme, accentColor]);

	if (!request) return null;

	const save = () => {
		if (!position) return;
		request.onSave(position.lat, position.lon);
		closeLocationEditor();
	};

	const remove = () => {
		request.onRemove();
		closeLocationEditor();
	};

	return (
		<Modal transparent animationType='fade' visible onRequestClose={closeLocationEditor}>
			<KeyboardAvoidingView behavior='height' style={styles.backdrop}>
				<View style={styles.card}>
					<View style={styles.map}>
						<WebView
							ref={webViewRef}
							source={{ html, baseUrl: 'https://oaklin.app/' }}
							originWhitelist={['*']}
							javaScriptEnabled={true}
							onMessage={onMessage}
							style={{ flex: 1 }}
						/>
					</View>
					<ScrollView style={styles.body} keyboardShouldPersistTaps='handled'>
						<Text style={styles.title} numberOfLines={2}>{`Standort: ${request.title || 'Notiz'}`}</Text>
						{!!request.notice && <Text style={styles.notice}>{request.notice}</Text>}
						<Text style={styles.hint}>In die Karte tippen oder die Markierung verschieben. Oder Koordinaten eingeben, z. B. 54.7826, 9.4366.</Text>
						<TextInput
							style={styles.input}
							value={text}
							onChangeText={onTextChange}
							placeholder='Breitengrad, Längengrad'
							placeholderTextColor={theme.colorFaded}
							keyboardType='numbers-and-punctuation'
						/>
						{!!status && <Text style={styles.status}>{status}</Text>}
						{sameLocationIds.length > 0 && <View style={styles.warningBox}>
							<Text style={styles.notice}>{`${sameLocationIds.length} weitere Notizen haben genau diesen Standort. Oft ist das nur der ungefähre Standort des Internetanbieters.`}</Text>
							<Pressable style={styles.secondary} onPress={() => void removeAtSameLocation()} accessibilityRole='button'>
								<Text style={styles.secondaryText}>{`Bei allen ${sameLocationIds.length + 1} entfernen`}</Text>
							</Pressable>
						</View>}
						<Pressable style={[styles.primary, !position && { opacity: 0.5 }]} disabled={!position} onPress={save} accessibilityRole='button'>
							<Text style={styles.primaryText}>Speichern</Text>
						</Pressable>
						<View style={styles.row}>
							<Pressable style={styles.secondary} onPress={() => void locateMe()} accessibilityRole='button'>
								<Text style={styles.secondaryText}>Mein Standort</Text>
							</Pressable>
							{request.initial && <Pressable style={styles.secondary} onPress={remove} accessibilityRole='button'>
								<Text style={styles.secondaryText}>Entfernen</Text>
							</Pressable>}
							<Pressable style={styles.secondary} onPress={closeLocationEditor} accessibilityRole='button'>
								<Text style={styles.secondaryText}>Abbrechen</Text>
							</Pressable>
						</View>
					</ScrollView>
				</View>
			</KeyboardAvoidingView>
		</Modal>
	);
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
}))(LocationEditor);
