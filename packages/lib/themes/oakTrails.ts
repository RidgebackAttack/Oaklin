import { Theme, ThemeAppearance } from './type';
import oakTrailsNoteCss, { oakTrailsFontFaceCss } from './oakTrailsNoteCss';

// Oaklin: colours taken from the OakTrails banner (sage background, forest green, oak brown, sun yellow)
const theme: Theme = {
	appearance: ThemeAppearance.Light,

	backgroundColor: '#ffffff',
	backgroundColorTransparent: 'rgba(255,255,255,0.9)',
	oddBackgroundColor: '#f1f5ef',
	color: '#1c2a22',
	colorError: '#b03a36',
	colorCorrect: '#2f5d43',
	colorWarn: '#a86a35',
	colorWarnUrl: '#2f5d43',
	colorFaded: '#5b6e62',
	dividerColor: '#d5e0d6',
	selectedColor: '#dde8df',
	urlColor: '#2f5d43',
	colorErrorSelected: '#8f2e2a',
	shadowColor: 'rgba(31,58,46,0.15)',

	backgroundColor2: '#1f3a2e',
	color2: '#f1f5ef',
	selectedColor2: '#2f5d43',
	colorError2: '#ff8f8a',
	colorPublished2: '#a9c4ae',
	colorWarn2: '#f2c46b',
	colorWarn3: '#a86a35',
	backgroundColorTransparent2: 'rgba(31,58,46,0.1)',

	backgroundColor3: '#f1f5ef',
	backgroundColorHover3: '#dde8df',
	color3: '#46624f',

	backgroundColor4: '#ffffff',
	color4: '#2f5d43',
	backgroundColor4Dimmed: '#e6eee7',

	backgroundColor5: '#2f5d43',
	color5: '#ffffff',

	raisedBackgroundColor: '#e6eee7',
	raisedColor: '#1f3a2e',
	searchMarkerBackgroundColor: '#f2c46b',
	searchMarkerColor: 'black',

	warningBackgroundColor: '#fbe3a6',
	destructiveColor: '#b03a36',

	tableBackgroundColor: '#f7faf6',
	codeBackgroundColor: '#f1f5ef',
	codeBorderColor: '#d5e0d6',
	codeColor: '#1f3a2e',

	blockQuoteOpacity: 0.85,

	codeMirrorTheme: 'default',
	codeThemeCss: 'atom-one-light.css',

	headerBackgroundColor: '#e6eee7',
	textSelectionColor: '#8dae8f',
	colorBright2: '#ffffff',

	sideMenuBackgroundColor: '#e6eee7',
	sideMenuShowLogo: true,
	sideMenuShowLandscape: true,
	sideMenuBoldItems: true,
	selectionAccentColor: '#2f5d43',
	appFontFamily: 'Tinos',
	appFontFaceCss: oakTrailsFontFaceCss,
	noteCustomCss: oakTrailsNoteCss,
	oaklinMaterial3: true,
};

export default theme;
