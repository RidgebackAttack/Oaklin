import * as React from 'react';
import { TouchableRipple, TouchableRippleProps, Text } from 'react-native-paper';
import { StyleProp, StyleSheet, TextStyle, View } from 'react-native';
import Icon from '../Icon';
import { _ } from '@joplin/lib/locale';
import shim from '@joplin/lib/shim';
import { themeStyle } from '../global-style';

export enum ToggleState {
	Hidden = 0,
	Expanded,
	Collapsed,
}

type Props = {
	icon: React.ReactNode|null;
	text: string;
	textStyle?: StyleProp<TextStyle>;
	touchableProps: Partial<TouchableRippleProps>;
	themeId: number;

	selected: boolean;
	depth: number;
	// Oaklin: small caret before the name, as on desktop, instead of the toggle on the right
	leftToggle?: boolean;
} & (
	{ toggleState: ToggleState.Collapsed|ToggleState.Expanded; onToggle: ()=> void }
	| { toggleState: ToggleState.Hidden; onToggle?: ()=> void }
);

const SideMenuItem: React.FC<Props> = ({
	icon, text, textStyle, touchableProps, toggleState, themeId, onToggle, selected, depth, leftToggle,
}) => {
	const styles = useStyles({ themeId, depth, selected, hasIcon: !!icon, hasToggle: toggleState !== ToggleState.Hidden && !leftToggle, leftToggle: !!leftToggle });

	let leftToggleButton: React.ReactNode|null = null;
	if (leftToggle) {
		const collapsed = toggleState === ToggleState.Collapsed;
		leftToggleButton = toggleState === ToggleState.Hidden ? <View style={styles.leftToggle} /> : (
			<TouchableRipple
				style={styles.leftToggle}
				onPress={onToggle}
				borderless
				accessibilityLabel={collapsed ? _('Expand %s', text) : _('Collapse %s', text)}
				aria-pressed={!collapsed}
				accessibilityState={{ checked: !collapsed }}
				accessibilityRole={shim.mobilePlatform() === 'web' ? 'button' : 'togglebutton'}
			>
				<Icon name={collapsed ? 'fas fa-caret-right' : 'fas fa-caret-down'} style={styles.leftToggleIcon} accessibilityLabel={null} />
			</TouchableRipple>
		);
	}

	let toggleButton: React.ReactNode|null = null;
	if (toggleState !== ToggleState.Hidden && !leftToggle) {
		const collapsed = toggleState === ToggleState.Collapsed;
		const toggleIcon = <Icon
			name={collapsed ? 'ionicon chevron-down' : 'ionicon chevron-up'}
			style={styles.toggleIcon}
			accessibilityLabel={null}
		/>;
		toggleButton = (
			<TouchableRipple
				style={styles.toggleIconWrapper}
				onPress={onToggle}
				accessibilityLabel={collapsed ? _('Expand %s', text) : _('Collapse %s', text)}

				aria-pressed={!collapsed}
				accessibilityState={{ checked: !collapsed }}
				// The togglebutton role is only supported on Android and iOS.
				// On web, the button role with aria-pressed creates a togglebutton.
				accessibilityRole={shim.mobilePlatform() === 'web' ? 'button' : 'togglebutton'}
			>
				{toggleIcon}
			</TouchableRipple>
		);
	}

	// React Native doesn't seem to include an equivalent to web's aria-level.
	// To allow screen reader users to determine whether a notebook is a subnotebook or not,
	// depth is specified with an accessibilityLabel:
	const folderDepthDescription = depth > 0 ? _('(level %d)', depth) : '';
	const accessibilityLabel = `${text}  ${folderDepthDescription}`.trim();

	return (
		<View style={styles.buttonWrapper}>
			<TouchableRipple
				style={styles.button}
				role='button'
				{...touchableProps}
			>
				<View style={styles.buttonContent}>
					{leftToggleButton}
					{icon}
					<Text
						numberOfLines={1}
						accessibilityLabel={accessibilityLabel}
						style={[styles.text, textStyle]}
					>
						{text}
					</Text>
				</View>
			</TouchableRipple>
			{toggleButton}
		</View>
	);
};

interface StylesProps {
	themeId: number;
	depth: number;
	selected: boolean;
	hasIcon: boolean;
	hasToggle: boolean;
	leftToggle: boolean;
}

const useStyles = ({ themeId, depth, selected, hasIcon, hasToggle, leftToggle }: StylesProps) => {
	return React.useMemo(() => {
		const theme = themeStyle(themeId);
		const indent = depth * (leftToggle ? 16 : 10);
		const iconMarginRight = depth === 0 ? theme.marginSmall : theme.marginExtraSmall;
		return StyleSheet.create({
			buttonWrapper: {
				flexDirection: 'row',
			},
			button: {
				flex: 1,
				flexBasis: 'auto',
				height: 42,
			},
			buttonContent: {
				flex: 1,
				flexDirection: 'row',
				flexBasis: 'auto',
				alignItems: 'center',
				paddingRight: theme.marginRight,

				backgroundColor: selected ? theme.selectedColor : undefined,
				paddingLeft: indent + theme.marginLeft,
				...(theme.selectionAccentColor ? {
					marginLeft: theme.marginExtraSmall,
					marginRight: hasToggle ? 0 : theme.marginSmall,
					borderTopLeftRadius: 6,
					borderBottomLeftRadius: 6,
					borderTopRightRadius: hasToggle ? 0 : 21,
					borderBottomRightRadius: hasToggle ? 0 : 21,
					borderLeftWidth: 3,
					borderLeftColor: selected ? theme.selectionAccentColor : 'transparent',
					paddingLeft: Math.max(0, indent + theme.marginLeft - theme.marginExtraSmall - 3 - (leftToggle ? 8 : 0)),
				} : {}),
			},
			text: {
				...theme.normalText,
				paddingLeft: hasIcon ? iconMarginRight : 0,
				fontWeight: theme.sideMenuBoldItems ? 'bold' : undefined,
			},
			leftToggle: {
				width: 20,
				height: 32,
				alignItems: 'center',
				justifyContent: 'center',
				borderRadius: 10,
			},
			leftToggleIcon: {
				fontSize: 14,
				color: theme.colorFaded,
			},
			toggleIcon: {
				...theme.icon,
				fontSize: theme.fontSizeLarger,
				color: theme.color,
			},
			toggleIconWrapper: {
				paddingLeft: theme.margin,
				paddingRight: theme.margin,
				justifyContent: 'center',
				backgroundColor: selected ? theme.selectedColor : undefined,
				...(theme.selectionAccentColor ? {
					marginRight: theme.marginSmall,
					borderTopRightRadius: 21,
					borderBottomRightRadius: 21,
				} : {}),
			},
		});
	}, [themeId, selected, depth, hasIcon, hasToggle, leftToggle]);
};

export default SideMenuItem;
