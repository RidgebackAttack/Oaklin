import * as React from 'react';
import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { _ } from '@joplin/lib/locale';
import Icon from '../Icon';

interface Props {
	color: string;
}

const SyncIndicator: React.FC<Props> = props => {
	const rotation = useRef(new Animated.Value(0)).current;

	useEffect(() => {
		const animation = Animated.loop(
			Animated.timing(rotation, {
				toValue: 1,
				duration: 1500,
				easing: Easing.linear,
				useNativeDriver: true,
			}),
		);
		animation.start();
		return () => animation.stop();
	}, [rotation]);

	const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

	return (
		<Animated.View style={{ transform: [{ rotate }], marginHorizontal: 8 }}>
			<Icon name='ionicon sync' style={{ color: props.color, fontSize: 18 }} accessibilityLabel={_('Synchronise')} />
		</Animated.View>
	);
};

export default SyncIndicator;
