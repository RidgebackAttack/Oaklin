export interface LocationEditorRequest {
	noteId: string;
	title: string;
	// null when the note has no location yet
	initial: { lat: number; lon: number }|null;
	// Shown above the map, e.g. why the editor was opened automatically
	notice?: string;
	onSave: (lat: number, lon: number)=> void;
	onRemove: ()=> void;
}

type Listener = (request: LocationEditorRequest|null)=> void;

const listeners = new Set<Listener>();
let current: LocationEditorRequest|null = null;

export const openLocationEditor = (request: LocationEditorRequest) => {
	current = request;
	for (const listener of listeners) listener(current);
};

export const closeLocationEditor = () => {
	current = null;
	for (const listener of listeners) listener(null);
};

export const onLocationEditorChanged = (listener: Listener) => {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
};

export const currentLocationEditor = () => current;

export const hasLocation = (latitude: unknown, longitude: unknown) => {
	const lat = Number(latitude);
	const lon = Number(longitude);
	return Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
};

export const parseCoordinates = (text: string) => {
	const match = text.trim().match(/^(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)$/);
	if (!match) return null;
	const lat = Number(match[1].replace(',', '.'));
	const lon = Number(match[2].replace(',', '.'));
	if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
	return { lat, lon };
};
