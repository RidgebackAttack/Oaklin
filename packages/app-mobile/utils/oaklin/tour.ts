import { NativeModules, Platform } from 'react-native';

export interface TourStop {
	id: string;
	title: string;
	lat: number;
	lon: number;
	order: number|null;
}

// A stop counts as reached within this distance; GPS in towns is often 10–20 m off
export const arrivalRadiusMeters = 35;

export const distanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
	const toRad = (deg: number) => deg * Math.PI / 180;
	const dLat = toRad(lat2 - lat1);
	const dLon = toRad(lon2 - lon1);
	const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
	return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const formatDistance = (meters: number) => {
	if (meters < 1000) return `${Math.round(meters / 5) * 5} m`;
	return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
};

// Numbered tours are walked in order; otherwise the closest stop not visited yet comes next
export const nextStop = (stops: TourStop[], visited: Set<string>, lat: number, lon: number, ordered: boolean) => {
	const remaining = stops.filter(s => !visited.has(s.id));
	if (!remaining.length) return null;
	if (ordered) return remaining[0];
	return remaining.reduce((best, stop) => {
		return distanceMeters(lat, lon, stop.lat, stop.lon) < distanceMeters(lat, lon, best.lat, best.lon) ? stop : best;
	});
};

export const setKeepScreenOn = (on: boolean) => {
	if (Platform.OS !== 'android') return;
	NativeModules.OaklinScreen?.setKeepAwake(on);
};
