import { RenderSettings, RendererSetupOptions } from '../Renderer';
import { WebViewLib } from '../types';

interface ExtendedWindow extends Window {
	webviewLib: WebViewLib;
	ReactNativeWebView?: { postMessage(message: string): void };
	oaklinShowPdfPreview?: (resourceId: string, dataUrl: string, pages: number)=> void;
}

declare const window: ExtendedWindow;

// Oaklin: asks the app for a picture of the first page of each PDF attachment and shows it below the link
const setupPdfPreviews = () => {
	const pdfLinks = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-resource-id]'))
		.filter(link => !!link.querySelector('.resource-icon.fa-file-pdf'));

	const requestPreviews = () => {
		for (const link of pdfLinks()) {
			const id = link.getAttribute('data-resource-id');
			// A re-rendered note has new link elements, which ask again (the picture is cached by then)
			if (!id || link.dataset.oaklinPreview) continue;
			link.dataset.oaklinPreview = 'requested';
			window.ReactNativeWebView?.postMessage(`oaklinPdf:${id}`);
		}
	};

	window.oaklinShowPdfPreview = (resourceId, dataUrl, pages) => {
		for (const link of pdfLinks()) {
			if (link.getAttribute('data-resource-id') !== resourceId || link.dataset.oaklinPreview === 'shown') continue;
			link.dataset.oaklinPreview = 'shown';
			const figure = document.createElement('div');
			figure.className = 'oaklin-pdf-preview';
			figure.style.cssText = 'margin: 8px 0 14px; max-width: 520px; cursor: pointer;';
			const image = document.createElement('img');
			image.src = dataUrl;
			image.alt = link.textContent ?? 'PDF';
			image.style.cssText = 'display: block; width: 100%; height: auto; border-radius: 10px; border: 1px solid rgba(128,128,128,.35); box-shadow: 0 2px 6px rgba(0,0,0,.15); background: #fff;';
			const caption = document.createElement('div');
			caption.textContent = `${pages === 1 ? '1 Seite' : `${pages} Seiten`} · Tippen zum Öffnen`;
			caption.style.cssText = 'font-size: 0.85em; opacity: .7; margin-top: 4px;';
			figure.appendChild(image);
			figure.appendChild(caption);
			figure.addEventListener('click', () => link.click());
			link.insertAdjacentElement('afterend', figure);
		}
	};

	requestPreviews();
	new MutationObserver(() => requestPreviews()).observe(document.body, { childList: true, subtree: true });
};

const afterFullPageRender = (
	_setupOptions: RendererSetupOptions,
	renderSettings: RenderSettings,
) => {
	const readyStateCheckInterval = setInterval(() => {
		if (document.readyState === 'complete') {
			clearInterval(readyStateCheckInterval);
			// Oaklin: notebooks can have their own download mode, so not-yet-downloaded attachments are always tappable
			window.webviewLib.setupResourceManualDownload();
			setupPdfPreviews();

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
