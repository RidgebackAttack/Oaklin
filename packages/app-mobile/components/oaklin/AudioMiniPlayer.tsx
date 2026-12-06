import * as React from 'react';
import { useEffect, useMemo, useReducer } from 'react';
import { DimensionValue, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayerStatus, AudioPlayer } from 'expo-audio';
import { connect } from 'react-redux';
import Icon from '../Icon';
import { themeStyle } from '../global-style';
import { AppState } from '../../utils/types';
import { currentAudioPlayer, currentNowPlaying, currentRate, cycleAudioRate, onAudioPlayerChanged, seekAudioBy, stopAudio, toggleAudio } from '../../utils/oaklin/audioPlayer';

interface Props {
	themeId: number;
}

const formatSeconds = (value: number) => {
	const total = Math.max(0, Math.floor(value || 0));
	const minutes = Math.floor(total / 60);
	const seconds = total % 60;
	return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};

const useStyles = (themeId: number) => {
	return useMemo(() => {
		const theme = themeStyle(themeId);
		return StyleSheet.create({
			root: {
				backgroundColor: theme.raisedBackgroundColor ?? theme.oddBackgroundColor,
				borderTopLeftRadius: theme.oaklinMaterial3 ? 16 : 0,
				borderTopRightRadius: theme.oaklinMaterial3 ? 16 : 0,
				borderTopWidth: theme.oaklinMaterial3 ? 0 : 1,
				borderColor: theme.dividerColor,
				paddingHorizontal: theme.marginMedium,
				paddingTop: 6,
				paddingBottom: 8,
			},
			progressTrack: {
				height: 3,
				borderRadius: 2,
				backgroundColor: theme.dividerColor,
				marginBottom: 6,
				overflow: 'hidden',
			},
			progressFill: {
				height: 3,
				backgroundColor: theme.selectionAccentColor ?? theme.color4,
			},
			row: {
				flexDirection: 'row',
				alignItems: 'center',
			},
			texts: {
				flex: 1,
				marginRight: 4,
			},
			title: {
				color: theme.color,
				fontSize: theme.fontSize,
				fontFamily: theme.appFontFamily,
				fontWeight: 'bold',
			},
			subtitle: {
				color: theme.colorFaded,
				fontSize: theme.fontSizeSmaller,
				fontFamily: theme.appFontFamily,
			},
			button: {
				width: 40,
				height: 40,
				borderRadius: 20,
				alignItems: 'center',
				justifyContent: 'center',
			},
			icon: {
				color: theme.color,
				fontSize: 22,
			},
			rate: {
				color: theme.color,
				fontSize: theme.fontSizeSmaller,
				fontWeight: 'bold',
			},
		});
	}, [themeId]);
};

const PlayerBar: React.FC<{ player: AudioPlayer; themeId: number }> = ({ player, themeId }) => {
	const styles = useStyles(themeId);
	const status = useAudioPlayerStatus(player);
	const nowPlaying = currentNowPlaying();
	const progress = status.duration ? Math.min(1, status.currentTime / status.duration) : 0;

	return (
		<View style={styles.root}>
			<View style={styles.progressTrack}>
				<View style={[styles.progressFill, { width: `${progress * 100}%` as DimensionValue }]} />
			</View>
			<View style={styles.row}>
				<View style={styles.texts}>
					<Text style={styles.title} numberOfLines={1}>{nowPlaying?.title}</Text>
					<Text style={styles.subtitle} numberOfLines={1}>
						{`${formatSeconds(status.currentTime)} / ${formatSeconds(status.duration)}${nowPlaying?.subtitle ? ` · ${nowPlaying.subtitle}` : ''}`}
					</Text>
				</View>
				<Pressable style={styles.button} onPress={() => void seekAudioBy(-15)} accessibilityLabel='15 Sekunden zurück'>
					<Icon name='material rewind-15' style={styles.icon} accessibilityLabel={null} />
				</Pressable>
				<Pressable style={styles.button} onPress={toggleAudio} accessibilityLabel={status.playing ? 'Pause' : 'Abspielen'}>
					<Icon name={status.playing ? 'material pause' : 'material play'} style={styles.icon} accessibilityLabel={null} />
				</Pressable>
				<Pressable style={styles.button} onPress={() => void seekAudioBy(15)} accessibilityLabel='15 Sekunden vor'>
					<Icon name='material fast-forward-15' style={styles.icon} accessibilityLabel={null} />
				</Pressable>
				<Pressable style={styles.button} onPress={cycleAudioRate} accessibilityLabel='Geschwindigkeit'>
					<Text style={styles.rate}>{`${currentRate()}×`}</Text>
				</Pressable>
				<Pressable style={styles.button} onPress={stopAudio} accessibilityLabel='Wiedergabe beenden'>
					<Icon name='material close' style={styles.icon} accessibilityLabel={null} />
				</Pressable>
			</View>
		</View>
	);
};

const AudioMiniPlayer: React.FC<Props> = props => {
	const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
	useEffect(() => onAudioPlayerChanged(forceUpdate), []);

	const player = currentAudioPlayer();
	if (!player) return null;
	return <PlayerBar key={currentNowPlaying()?.resourceId} player={player} themeId={props.themeId} />;
};

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
}))(AudioMiniPlayer);
