import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import Note from '@joplin/lib/models/Note';
import Resource from '@joplin/lib/models/Resource';
import ResourceFetcher from '@joplin/lib/services/ResourceFetcher';
import { ResourceEntity } from '@joplin/lib/services/database/types';
import Logger from '@joplin/utils/Logger';

const logger = Logger.create('oaklin/audioPlayer');

export interface NowPlaying {
	resourceId: string;
	title: string;
	subtitle: string;
}

type Listener = ()=> void;

const rates = [1, 1.25, 1.5, 0.75];

let player: AudioPlayer|null = null;
let nowPlaying: NowPlaying|null = null;
let rateIndex = 0;
const listeners = new Set<Listener>();

const notify = () => {
	for (const listener of listeners) listener();
};

export const onAudioPlayerChanged = (listener: Listener) => {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
};

export const currentAudioPlayer = () => player;
export const currentNowPlaying = () => nowPlaying;
export const currentRate = () => rates[rateIndex];

const isAudio = (resource: ResourceEntity) => (resource.mime ?? '').startsWith('audio/');

export const noteAudioResources = async (noteBody: string) => {
	const ids = await Note.linkedResourceIds(noteBody ?? '');
	if (!ids.length) return [];
	const resources: ResourceEntity[] = await Resource.byIds(ids);
	return resources.filter(isAudio);
};

export const playAudioResource = async (resource: ResourceEntity, subtitle: string) => {
	if (!await Resource.isReady(resource)) {
		await ResourceFetcher.instance().markForDownload([resource.id]);
		throw new Error('Die Audiodatei wird gerade heruntergeladen. Bitte in einem Moment noch einmal versuchen.');
	}

	// Lock screen controls need "doNotMix"; without them Android stops background playback after a few minutes
	await setAudioModeAsync({
		playsInSilentMode: true,
		shouldPlayInBackground: true,
		interruptionMode: 'doNotMix',
	});

	const source = { uri: `file://${Resource.fullPath(resource)}` };
	const title = resource.title || 'Audio';
	if (!player) {
		player = createAudioPlayer(source, { updateInterval: 500 });
	} else {
		player.replace(source);
	}
	player.setPlaybackRate(rates[rateIndex]);
	try {
		player.setActiveForLockScreen(true, { title, artist: subtitle, albumTitle: 'Oaklin' });
	} catch (error) {
		logger.warn('Lock screen controls not available', error);
	}
	player.play();
	nowPlaying = { resourceId: resource.id, title, subtitle };
	notify();
};

export const toggleAudio = () => {
	if (!player) return;
	if (player.playing) player.pause();
	else player.play();
};

export const seekAudioBy = async (seconds: number) => {
	if (!player) return;
	const target = Math.max(0, Math.min(player.duration || 0, player.currentTime + seconds));
	await player.seekTo(target);
};

export const cycleAudioRate = () => {
	rateIndex = (rateIndex + 1) % rates.length;
	player?.setPlaybackRate(rates[rateIndex]);
	notify();
};

export const stopAudio = () => {
	const stopped = player;
	player = null;
	nowPlaying = null;
	// Unmount the player bar before the native player goes away
	notify();
	if (!stopped) return;
	try {
		stopped.clearLockScreenControls();
		stopped.pause();
		stopped.remove();
	} catch (error) {
		logger.warn('Could not stop player', error);
	}
};
