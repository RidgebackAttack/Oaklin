import * as React from 'react';
import { useMemo, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, Vibration, View, ViewStyle } from 'react-native';

export interface SwipeAction {
	label: string;
	color: string;
	onAction: ()=> void;
}

interface Props {
	enabled: boolean;
	// Revealed when swiping to the right
	rightSwipe: SwipeAction|null;
	// Revealed when swiping to the left
	leftSwipe: SwipeAction|null;
	style?: ViewStyle;
	children: React.ReactNode;
}

const threshold = 90;

// Oaklin: horizontal swipe actions for note cards, with a short vibration once the action would trigger
const SwipeableRow: React.FC<Props> = ({ enabled, rightSwipe, leftSwipe, style, children }) => {
	const translateX = useRef(new Animated.Value(0)).current;
	const armed = useRef(false);
	const actions = useRef({ rightSwipe, leftSwipe });
	actions.current = { rightSwipe, leftSwipe };

	const responder = useMemo(() => PanResponder.create({
		onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 14 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2,
		onPanResponderTerminationRequest: () => false,
		onPanResponderGrant: () => {
			armed.current = false;
		},
		onPanResponderMove: (_event, gesture) => {
			const { rightSwipe: right, leftSwipe: left } = actions.current;
			const dx = gesture.dx > 0 ? (right ? gesture.dx : 0) : (left ? gesture.dx : 0);
			translateX.setValue(dx);
			const nowArmed = Math.abs(dx) >= threshold;
			if (nowArmed && !armed.current) Vibration.vibrate(15);
			armed.current = nowArmed;
		},
		onPanResponderRelease: (_event, gesture) => {
			const { rightSwipe: right, leftSwipe: left } = actions.current;
			const action = gesture.dx >= threshold ? right : gesture.dx <= -threshold ? left : null;
			Animated.spring(translateX, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
			if (action) action.onAction();
		},
		onPanResponderTerminate: () => {
			Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
		},
	}), [translateX]);

	if (!enabled || (!rightSwipe && !leftSwipe)) return <View style={style}>{children}</View>;

	const rightOpacity = translateX.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
	const leftOpacity = translateX.interpolate({ inputRange: [-1, 0], outputRange: [1, 0], extrapolate: 'clamp' });

	return (
		<View style={style}>
			{rightSwipe && <Animated.View style={[styles.background, styles.backgroundLeft, { backgroundColor: rightSwipe.color, opacity: rightOpacity }]}>
				<Text style={styles.label}>{rightSwipe.label}</Text>
			</Animated.View>}
			{leftSwipe && <Animated.View style={[styles.background, styles.backgroundRight, { backgroundColor: leftSwipe.color, opacity: leftOpacity }]}>
				<Text style={styles.label}>{leftSwipe.label}</Text>
			</Animated.View>}
			<Animated.View style={{ transform: [{ translateX }] }} {...responder.panHandlers}>
				{children}
			</Animated.View>
		</View>
	);
};

const styles = StyleSheet.create({
	background: {
		position: 'absolute',
		top: 4,
		bottom: 4,
		left: 12,
		right: 12,
		borderRadius: 16,
		justifyContent: 'center',
		paddingHorizontal: 18,
	},
	backgroundLeft: {
		alignItems: 'flex-start',
	},
	backgroundRight: {
		alignItems: 'flex-end',
	},
	label: {
		color: '#ffffff',
		fontSize: 15,
		fontWeight: 'bold',
	},
});

export default SwipeableRow;
