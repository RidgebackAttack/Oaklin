import { Theme, ThemeAppearance } from './type';
import { oakTrailsFontFaceCss, oakTrailsNightNoteCss } from './oakTrailsNoteCss';

// Oaklin: night variant of the OakTrails theme (dark forest green, sage accents)
const theme: Theme = {
	appearance: ThemeAppearance.Dark,

	backgroundColor: '#18271f',
	backgroundColorTransparent: 'rgba(24,39,31,0.9)',
	oddBackgroundColor: '#121e17',
	color: '#e8efe9',
	colorError: '#ff8f8a',
	colorCorrect: '#8dae8f',
	colorWarn: '#f2c46b',
	colorWarnUrl: '#f2c46b',
	colorFaded: '#a9c4ae',
	dividerColor: '#2f4a3d',
	selectedColor: '#2a4436',
	urlColor: '#9cc6a5',
	colorErrorSelected: '#ffb3ae',
	shadowColor: 'rgba(0,0,0,0.5)',

	backgroundColor2: '#1f3a2e',
	color2: '#f1f5ef',
	selectedColor2: '#2f5d43',
	colorError2: '#ff8f8a',
	colorPublished2: '#a9c4ae',
	colorWarn2: '#f2c46b',
	colorWarn3: '#d9a35f',
	backgroundColorTransparent2: 'rgba(0,0,0,0.2)',

	backgroundColor3: '#1f3a2e',
	backgroundColorHover3: '#27463a',
	color3: '#a9c4ae',

	backgroundColor4: '#18271f',
	color4: '#9cc6a5',
	backgroundColor4Dimmed: '#27463a',

	backgroundColor5: '#8dae8f',
	color5: '#10231a',

	raisedBackgroundColor: '#27463a',
	raisedColor: '#eef3ec',
	searchMarkerBackgroundColor: '#f2c46b',
	searchMarkerColor: 'black',

	warningBackgroundColor: '#6b5420',
	destructiveColor: '#ff8f8a',

	tableBackgroundColor: '#1b2c23',
	codeBackgroundColor: '#132219',
	codeBorderColor: '#2f4a3d',
	codeColor: '#e6eee7',

	blockQuoteOpacity: 0.85,

	codeMirrorTheme: 'material-darker',
	codeThemeCss: 'atom-one-dark-reasonable.css',

	headerBackgroundColor: '#1f3a2e',
	textSelectionColor: '#3f7a56',
	colorBright2: '#ffffff',

	sideMenuBackgroundColor: '#1f3a2e',
	sideMenuShowLogo: true,
	sideMenuShowLandscape: true,
	sideMenuBoldItems: true,
	selectionAccentColor: '#8dae8f',
	appFontFamily: 'Tinos',
	appFontFaceCss: oakTrailsFontFaceCss,
	noteCustomCss: oakTrailsNightNoteCss,
	oaklinMaterial3: true,
};

export default theme;
