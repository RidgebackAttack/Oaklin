export interface LinkLocation {
	lat: number;
	lon: number;
	label: string;
	url: string;
}

type Listener = (location: LinkLocation|null)=> void;

const listeners = new Set<Listener>();
let current: LinkLocation|null = null;

const valid = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);

const pair = (text: string|null) => {
	const match = (text ?? '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
	return match ? { lat: Number(match[1]), lon: Number(match[2]) } : null;
};

// Recognises links to a position: geo: URIs, OpenStreetMap, Google Maps and Apple Maps links
export const parseLocationUrl = (url: string): LinkLocation|null => {
	if (!url) return null;
	let lat = NaN;
	let lon = NaN;
	let label = '';

	if (url.toLowerCase().startsWith('geo:')) {
		const rest = url.slice(4);
		const query = rest.includes('?') ? new URLSearchParams(rest.slice(rest.indexOf('?') + 1)) : null;
		const position = pair(rest.split('?')[0]) ?? pair(query?.get('q') ?? null);
		if (position) ({ lat, lon } = position);
		const named = (query?.get('q') ?? '').match(/\((.*)\)\s*$/);
		label = named ? named[1] : '';
	} else {
		let parsed: URL;
		try {
			parsed = new URL(url);
		} catch {
			return null;
		}
		const host = parsed.hostname.replace(/^www\./, '');
		const params = parsed.searchParams;

		if (host === 'openstreetmap.org' || host === 'osm.org' || host.endsWith('.openstreetmap.org')) {
			if (params.get('mlat') && params.get('mlon')) {
				lat = Number(params.get('mlat'));
				lon = Number(params.get('mlon'));
			} else {
				const hashMap = parsed.hash.match(/map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
				if (hashMap) {
					lat = Number(hashMap[1]);
					lon = Number(hashMap[2]);
				}
			}
		} else if (host.startsWith('maps.google.') || (host.startsWith('google.') && parsed.pathname.startsWith('/maps')) || host === 'maps.app.goo.gl') {
			const position = pair(params.get('q')) ?? pair(params.get('query')) ?? pair(params.get('ll')) ?? pair(params.get('destination'));
			const at = parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
			if (position) ({ lat, lon } = position);
			else if (at) {
				lat = Number(at[1]);
				lon = Number(at[2]);
			}
		} else if (host === 'maps.apple.com') {
			const position = pair(params.get('ll')) ?? pair(params.get('q'));
			if (position) ({ lat, lon } = position);
			label = params.get('q') && !pair(params.get('q')) ? params.get('q') : '';
		}
	}

	if (!valid(lat, lon)) return null;
	return { lat, lon, label, url };
};

export const showLocation = (location: LinkLocation) => {
	current = location;
	for (const listener of listeners) listener(current);
};

export const hideLocation = () => {
	current = null;
	for (const listener of listeners) listener(null);
};

export const onLocationChanged = (listener: Listener) => {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
};

export const currentLocation = () => current;
