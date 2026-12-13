import { RenderSettings, RendererSetupOptions } from '../Renderer';
import { WebViewLib } from '../types';
import setupPdfViewers from './oaklinPdfViewer';
import setupNoteNavigation from './oaklinNoteNavigation';

interface ExtendedWindow extends Window {
	webviewLib: WebViewLib;
}

declare const window: ExtendedWindow;

const afterFullPageRender = (
	_setupOptions: RendererSetupOptions,
	renderSettings: RenderSettings,
) => {
	const readyStateCheckInterval = setInterval(() => {
		if (document.readyState === 'complete') {
			clearInterval(readyStateCheckInterval);
			// Oaklin: notebooks can have their own download mode, so not-yet-downloaded attachments are always tappable
			window.webviewLib.setupResourceManualDownload();
			setupPdfViewers();
			setupNoteNavigation();

			const hash = renderSettings.noteHash;
			const initialScrollPercent = renderSettings.initialScrollPercent;

			// Don't scroll to a hash if we're given initial scroll (initial scroll
			// overrides scrolling to a hash).
			if ((initialScrollPercent ?? null) !== null) {
				const scrollingElement = document.scrollingElement ?? document.documentElement;
				scrollingElement.scrollTop = initialScrollPercent * scrollingElement.scrollHeight;
			} else if (hash) {
				// Gives it a bit of time before scrolling to the anchor
				// so that images are loaded.
				setTimeout(() => {
					const e = document.getElementById(hash);
					if (!e) {
						console.warn('Cannot find hash', hash);
						return;
					}
					e.scrollIntoView();
				}, 500);
			}
		}
	}, 10);
};

export default afterFullPageRender;
