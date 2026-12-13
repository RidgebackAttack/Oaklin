import { oakTrailsFontFaceCss } from '@joplin/lib/themes/oakTrailsNoteCss';
import loraFontFaceCss from './loraFontFaceCss';

// Oaklin: reading mode of the note viewer. Unset values keep the theme's look.
export type ReadingFont = 'tinos'|'lora'|'sans';
export type ReadingSpacing = 'tight'|'airy'|'wide';
export type ReadingWidth = 'narrow'|'medium'|'full';

export interface ReadingOptions {
	font?: ReadingFont;
	size?: number;
	spacing?: ReadingSpacing;
	width?: ReadingWidth;
}

export const readingFontLabels: Record<ReadingFont, string> = { tinos: 'Tinos', lora: 'Lora', sans: 'Sans' };
export const readingSpacingLabels: Record<ReadingSpacing, string> = { tight: 'eng', airy: 'luftig', wide: 'weit' };
export const readingWidthLabels: Record<ReadingWidth, string> = { narrow: 'schmal', medium: 'mittel', full: 'voll' };

const fontFamilies: Record<ReadingFont, string> = {
	tinos: '\'Tinos\', serif',
	lora: '\'OaklinLora\', serif',
	sans: 'Roboto, \'Noto Sans\', sans-serif',
};
const lineHeights: Record<ReadingSpacing, number> = { tight: 1.4, airy: 1.7, wide: 2 };
const maxWidths: Record<ReadingWidth, string> = { narrow: '30em', medium: '38em', full: 'none' };

export const readingMinSize = 13;
export const readingMaxSize = 28;

export const readingCss = (options: ReadingOptions) => {
	const rules: string[] = [];
	const textSelector = '#rendered-md, #rendered-md p, #rendered-md li, #rendered-md td, #rendered-md th, #rendered-md blockquote, #rendered-md dd, #rendered-md dt';
	const headingSelector = '#rendered-md h1, #rendered-md h2, #rendered-md h3, #rendered-md h4, #rendered-md h5, #rendered-md h6';

	if (options.font) {
		rules.push(options.font === 'tinos' ? oakTrailsFontFaceCss : options.font === 'lora' ? loraFontFaceCss : '');
		const family = fontFamilies[options.font];
		rules.push(`:root { --mint-font-text: ${family}; } body, ${textSelector}, ${headingSelector} { font-family: ${family} !important; }`);
	}
	if (options.size) {
		rules.push(`body, #rendered-md { font-size: ${options.size}px !important; } #rendered-md p, #rendered-md li, #rendered-md td, #rendered-md th { font-size: 1em !important; }`);
	}
	if (options.spacing) {
		rules.push(`body, ${textSelector} { line-height: ${lineHeights[options.spacing]} !important; }`);
	}
	if (options.width && options.width !== 'full') {
		rules.push(`#rendered-md { max-width: ${maxWidths[options.width]}; margin-left: auto !important; margin-right: auto !important; }`);
	}
	return rules.filter(rule => !!rule).join('\n');
};

export const readingCssInjection = (options: ReadingOptions) => `(function() {
	var style = document.getElementById('oaklin-reading');
	if (!style) {
		style = document.createElement('style');
		style.id = 'oaklin-reading';
		document.head.appendChild(style);
	}
	style.textContent = ${JSON.stringify(readingCss(options ?? {}))};
})();`;
