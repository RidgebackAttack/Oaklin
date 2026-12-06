import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { connect } from 'react-redux';
import shim from '@joplin/lib/shim';
import { themeStyle } from '../global-style';
import { AppState } from '../../utils/types';
import { currentLocation, hideLocation, LinkLocation, onLocationChanged } from '../../utils/oaklin/locationLinks';

interface Props {
	themeId: number;
}

const previewHtml = (location: LinkLocation, accentColor: string) => `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
<style>
	html, body, #map { height: 100%; margin: 0; background: #e4ebe1; }
	.pin { width: 18px; height: 18px; border-radius: 50%; background: ${accentColor}; border: 3px solid #fff; box-shadow: 0 1px 5px rgba(0,0,0,.45); }
	.error { padding: 12px; font: 14px sans-serif; color: #1c2a22; }
</style>
</head><body><div id="map"></div>
<script>
	if (!window.L) {
		document.body.innerHTML = '<div class="error">Keine Internetverbindung – die Kartenvorschau kann nicht geladen werden.</div>';
	} else {
		var position = [${location.lat}, ${location.lon}];
		var map = L.map('map', { zoomControl: false, attributionControl: true }).setView(position, 16);
		L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
		L.marker(position, { icon: L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(map);
	}
</script></body></html>`;

const LocationPopup: React.FC<Props> = props => {
	const [location, setLocation] = useState<LinkLocation|null>(currentLocation());
	useEffect(() => onLocationChanged(setLocation), []);

	const theme = themeStyle(props.themeId);
	const accentColor = theme.selectionAccentColor ?? theme.color4;

	const styles = useMemo(() => StyleSheet.create({
		backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
		card: { backgroundColor: theme.backgroundColor, borderRadius: 20, overflow: 'hidden', maxWidth: 520, width: '100%', alignSelf: 'center' },
		map: { height: 240, backgroundColor: theme.oddBackgroundColor },
		body: { padding: 16 },
		title: { color: theme.color, fontSize: theme.fontSize + 2, fontWeight: 'bold', fontFamily: theme.appFontFamily },
		coords: { color: theme.colorFaded, fontSize: theme.fontSizeSmaller, marginTop: 2, marginBottom: 12 },
		primary: { backgroundColor: accentColor, borderRadius: 22, paddingVertical: 11, alignItems: 'center', marginBottom: 8 },
		primaryText: { color: '#ffffff', fontSize: theme.fontSize, fontWeight: 'bold' },
		row: { flexDirection: 'row', gap: 8 },
		secondary: { flex: 1, backgroundColor: theme.oddBackgroundColor, borderRadius: 22, paddingVertical: 10, alignItems: 'center' },
		secondaryText: { color: theme.color, fontSize: theme.fontSize },
	}), [theme, accentColor]);

	if (!location) return null;

	const coords = `${location.lat.toFixed(5)}, ${location.lon.toFixed(5)}`;
	const label = location.label || 'Position';

	const openInMapApp = () => {
		hideLocation();
		// geo: lets Android offer every installed map app (unless one has been set as default)
		void Linking.openURL(`geo:${location.lat},${location.lon}?q=${location.lat},${location.lon}(${encodeURIComponent(label)})`);
	};

	const openInBrowser = () => {
		hideLocation();
		if (!location.url.toLowerCase().startsWith('geo:')) shim.openUrl(location.url);
		else shim.openUrl(`https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lon}#map=17/${location.lat}/${location.lon}`);
	};

	return (
		<Modal transparent animationType='fade' visible onRequestClose={hideLocation}>
			<Pressable style={styles.backdrop} onPress={hideLocation}>
				<Pressable style={styles.card} onPress={() => {}}>
					<View style={styles.map}>
						<WebView
							source={{ html: previewHtml(location, accentColor), baseUrl: 'https://oaklin.app/' }}
							originWhitelist={['*']}
							javaScriptEnabled={true}
							style={{ flex: 1 }}
						/>
					</View>
					<View style={styles.body}>
						<Text style={styles.title} numberOfLines={2}>{label}</Text>
						<Text style={styles.coords} selectable>{coords}</Text>
						<Pressable style={styles.primary} onPress={openInMapApp} accessibilityRole='button'>
							<Text style={styles.primaryText}>In Karten-App öffnen</Text>
						</Pressable>
						<View style={styles.row}>
							<Pressable style={styles.secondary} onPress={openInBrowser} accessibilityRole='button'>
								<Text style={styles.secondaryText}>Im Browser</Text>
							</Pressable>
							<Pressable style={styles.secondary} onPress={hideLocation} accessibilityRole='button'>
								<Text style={styles.secondaryText}>Schließen</Text>
							</Pressable>
						</View>
					</View>
				</Pressable>
			</Pressable>
		</Modal>
	);
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
}))(LocationPopup);
