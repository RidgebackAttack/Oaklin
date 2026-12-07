export interface MapMarker {
	id: string;
	title: string;
	folder: string;
	lat: number;
	lon: number;
	order: number|null;
}

interface Options {
	markers: MapMarker[];
	connect: boolean;
	accentColor: string;
	dark: boolean;
}

// Leaflet with OpenStreetMap tiles. Both need a network connection; the notes themselves stay available offline.
const mapHtml = ({ markers, connect, accentColor, dark }: Options) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" crossorigin="">
<link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" crossorigin="">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js" crossorigin=""></script>
<style>
	html, body, #map { height: 100%; margin: 0; }
	body { font-family: "Tinos", "Times New Roman", serif; background: ${dark ? '#18271f' : '#f1f5ef'}; }
	${dark ? '.leaflet-tile-pane { filter: brightness(0.75) contrast(1.1) saturate(0.8); }' : ''}
	.stop { width: 28px; height: 28px; border-radius: 50%; background: ${accentColor}; color: #fff; border: 2px solid #fff;
		box-shadow: 0 1px 4px rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; font: bold 13px sans-serif; }
	.me { width: 16px; height: 16px; border-radius: 50%; background: #1a73e8; border: 3px solid #fff; box-shadow: 0 0 0 2px rgba(26,115,232,.35); }
	.visited .stop, .visited .dot { background: #8a8a8a; opacity: .75; }
	.dot { width: 16px; height: 16px; border-radius: 50%; background: ${accentColor}; border: 2px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.4); }
	.popup-title { font-weight: bold; font-size: 15px; margin-bottom: 2px; }
	.popup-folder { font-size: 13px; opacity: .7; margin-bottom: 8px; }
	.popup-buttons { display: flex; gap: 8px; }
	.popup-buttons button { flex: 1; border: 0; border-radius: 16px; padding: 8px 10px; font-size: 14px; background: ${accentColor}; color: #fff; }
	.popup-buttons button.secondary { background: #e4ebe1; color: #1c2a22; }
	.locate { position: absolute; right: 12px; bottom: 24px; z-index: 1000; width: 48px; height: 48px; border-radius: 24px; border: 0;
		background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.35); font-size: 22px; }
	.error { padding: 16px; font-size: 16px; color: ${dark ? '#e4ebe1' : '#1c2a22'}; }
</style>
</head>
<body>
<div id="map"></div>
<button class="locate" id="locate" aria-label="Mein Standort">◎</button>
<script>
(function() {
	var markers = ${JSON.stringify(markers).replace(/</g, '\\u003c')};
	var connect = ${connect ? 'true' : 'false'};
	var post = function(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };

	if (!window.L) {
		document.body.innerHTML = '<div class="error">Die Karte konnte nicht geladen werden. Für die Karte ist eine Internetverbindung nötig.</div>';
		return;
	}

	var map = L.map('map', { zoomControl: false });
	L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
		maxZoom: 19,
		attribution: '&copy; OpenStreetMap',
	}).addTo(map);

	var escapeHtml = function(text) {
		return String(text).replace(/[&<>"']/g, function(c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	};

	// Many notes share a place (e.g. created at home), so they are grouped unless they form a numbered tour
	var layer = (!connect && L.markerClusterGroup) ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 40 }) : L.layerGroup();
	layer.addTo(map);

	var points = [];
	var markerElements = {};
	markers.forEach(function(m) {
		var icon = connect
			? L.divIcon({ className: '', html: '<div class="stop">' + escapeHtml(String(m.order)) + '</div>', iconSize: [28, 28], iconAnchor: [14, 14] })
			: L.divIcon({ className: '', html: '<div class="dot"></div>', iconSize: [20, 20], iconAnchor: [10, 10] });
		var marker = L.marker([m.lat, m.lon], { icon: icon });
		markerElements[m.id] = marker;
		layer.addLayer(marker);
		var popup = document.createElement('div');
		popup.innerHTML = '<div class="popup-title">' + escapeHtml(m.title) + '</div>'
			+ (m.folder ? '<div class="popup-folder">' + escapeHtml(m.folder) + '</div>' : '')
			+ '<div class="popup-buttons"><button data-action="open">Öffnen</button><button class="secondary" data-action="navigate">Navigation</button></div>';
		popup.addEventListener('click', function(event) {
			var action = event.target && event.target.getAttribute('data-action');
			if (action === 'open') post({ type: 'open', id: m.id });
			if (action === 'navigate') post({ type: 'navigate', lat: m.lat, lon: m.lon, title: m.title });
		});
		marker.bindPopup(popup, { minWidth: 220 });
		points.push([m.lat, m.lon]);
	});

	if (connect) L.polyline(points, { color: '${accentColor}', weight: 4, opacity: 0.7, dashArray: '8 8' }).addTo(map);

	if (points.length === 1) map.setView(points[0], 16);
	else map.fitBounds(points, { padding: [40, 40] });

	window.oaklinMarkVisited = function(id) {
		var marker = markerElements[id];
		var element = marker && marker.getElement && marker.getElement();
		if (element) element.classList.add('visited');
	};
	window.oaklinResetVisited = function() {
		Object.keys(markerElements).forEach(function(id) {
			var element = markerElements[id].getElement && markerElements[id].getElement();
			if (element) element.classList.remove('visited');
		});
	};

	var me = null;
	var accuracyCircle = null;
	var centerOnNextFix = false;
	window.oaklinSetPosition = function(lat, lon, accuracy) {
		var latLng = [lat, lon];
		if (!me) {
			me = L.marker(latLng, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(map);
			accuracyCircle = L.circle(latLng, { radius: accuracy, color: '#1a73e8', weight: 1, fillOpacity: 0.1 }).addTo(map);
		} else {
			me.setLatLng(latLng);
			accuracyCircle.setLatLng(latLng).setRadius(accuracy);
		}
		if (centerOnNextFix) {
			centerOnNextFix = false;
			map.setView(latLng, Math.max(map.getZoom(), 16));
		}
	};

	document.getElementById('locate').addEventListener('click', function() {
		centerOnNextFix = true;
		if (me) {
			centerOnNextFix = false;
			map.setView(me.getLatLng(), Math.max(map.getZoom(), 16));
		}
		post({ type: 'locate' });
	});
})();
</script>
</body>
</html>`;

export default mapHtml;
