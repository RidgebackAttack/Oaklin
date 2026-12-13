import * as React from 'react';
import { useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, TouchableOpacity, View } from 'react-native';
import { connect } from 'react-redux';
import { _ } from '@joplin/lib/locale';
import { AppState } from '../../utils/types';
import { ProgressReport } from '@joplin/lib/Synchronizer';
import { DialogContext } from '../DialogManager';

interface Props {
	color: string;
	syncStarted: boolean;
	syncReport: ProgressReport;
}

type Status = 'idle'|'syncing'|'done'|'error';

const errorText = (report: ProgressReport) => (report?.errors ?? [])
	.map(error => typeof error === 'string' ? error : error?.message)
	.filter(text => !!text)
	.slice(0, 3)
	.join('\n\n');

const size = 18;

// Oaklin: spinning ring while syncing, a short tick when done, a red mark (tap for details) after errors
const SyncIndicator: React.FC<Props> = props => {
	const dialogs = useContext(DialogContext);
	const rotation = useRef(new Animated.Value(0)).current;
	const [status, setStatus] = useState<Status>(props.syncStarted ? 'syncing' : 'idle');
	const wasSyncing = useRef(props.syncStarted);

	useEffect(() => {
		if (props.syncStarted) {
			setStatus('syncing');
		} else if (wasSyncing.current) {
			setStatus(errorText(props.syncReport) ? 'error' : 'done');
		}
		wasSyncing.current = props.syncStarted;
	}, [props.syncStarted, props.syncReport]);

	useEffect(() => {
		if (status !== 'done') return () => {};
		const timeout = setTimeout(() => setStatus('idle'), 3000);
		return () => clearTimeout(timeout);
	}, [status]);

	useEffect(() => {
		if (status !== 'syncing') return () => {};
		rotation.setValue(0);
		const animation = Animated.loop(
			Animated.timing(rotation, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }),
		);
		animation.start();
		return () => animation.stop();
	}, [rotation, status]);

	if (status === 'idle') return null;

	const wrapper = { marginHorizontal: 8, width: size + 4, height: size + 4, alignItems: 'center' as const, justifyContent: 'center' as const };

	if (status === 'syncing') {
		const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
		return (
			<View style={wrapper} accessibilityLabel={_('Synchronise')}>
				<Animated.View style={{
					width: size, height: size, borderRadius: size / 2, borderWidth: 2.5,
					borderColor: `${props.color}55`, borderTopColor: props.color, transform: [{ rotate }],
				}}/>
			</View>
		);
	}

	const isError = status === 'error';
	const badge = (
		<View style={{ width: size + 2, height: size + 2, borderRadius: (size + 2) / 2, backgroundColor: isError ? '#b03a36' : props.color, alignItems: 'center', justifyContent: 'center' }}>
			<Text style={{ color: '#ffffff', fontSize: 12, fontWeight: 'bold', lineHeight: 14 }}>{isError ? '!' : '✓'}</Text>
		</View>
	);

	if (!isError) return <View style={wrapper} accessibilityLabel='Synchronisiert'>{badge}</View>;

	return (
		<TouchableOpacity
			style={wrapper}
			accessibilityRole='button'
			accessibilityLabel='Fehler beim Synchronisieren'
			onPress={() => dialogs.prompt('Fehler beim Synchronisieren', errorText(props.syncReport), [{ text: _('OK'), onPress: () => {} }])}
		>{badge}</TouchableOpacity>
	);
};

export default connect((state: AppState) => ({
	syncStarted: state.syncStarted,
	syncReport: state.syncReport,
}))(SyncIndicator);
