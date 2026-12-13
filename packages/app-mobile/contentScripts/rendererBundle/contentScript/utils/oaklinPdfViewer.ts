// Oaklin: PDF viewer inside the note. Shows the first page as a picture right away (rendered by the app) and
// switches to pdf.js (bundled in the app assets) for paging, zooming and selecting text.

interface PdfViewport { width: number; height: number }
interface PdfRenderTask { promise: Promise<void> }
interface PdfPage {
	getViewport(options: { scale: number }): PdfViewport;
	render(options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport; transform?: number[] }): PdfRenderTask;
	getTextContent(): Promise<unknown>;
}
interface PdfDocument {
	numPages: number;
	getPage(pageNumber: number): Promise<PdfPage>;
}
interface PdfJsLib {
	GlobalWorkerOptions: { workerSrc: string };
	getDocument(options: { url: string; standardFontDataUrl: string; isEvalSupported: boolean }): { promise: Promise<PdfDocument> };
	renderTextLayer(options: { textContent: unknown; container: HTMLElement; viewport: PdfViewport; textDivs: HTMLElement[] }): { promise: Promise<void> };
}

export interface PdfPreviewData {
	dataUrl: string;
	pages: number;
	fileUrl: string;
	shown: boolean;
}

interface ViewerWindow extends Window {
	pdfjsLib?: PdfJsLib;
	'pdfjs-dist/build/pdf'?: PdfJsLib;
	exports?: Record<string, PdfJsLib>;
	// Joplin's channel from the note viewer to the app (see contentScript/index.ts)
	joplinPostMessage_?: (message: string, args: unknown)=> void;
	oaklinShowPdfPreview?: (resourceId: string, data: PdfPreviewData)=> void;
}

declare const window: ViewerWindow;

const assetBase = 'file:///android_asset/oaklin-pdfjs/';
const zoomLevels = [1, 1.5, 2, 3];

let pdfJsPromise: Promise<PdfJsLib>|null = null;

const loadPdfJs = () => {
	if (!pdfJsPromise) {
		pdfJsPromise = new Promise((resolve, reject) => {
			if (window.pdfjsLib) {
				resolve(window.pdfjsLib);
				return;
			}
			const script = document.createElement('script');
			script.src = `${assetBase}pdf.min.js`;
			script.onload = () => {
				// The UMD build attaches itself elsewhere if the page happens to define "exports"
				const lib = window.pdfjsLib ?? window['pdfjs-dist/build/pdf'] ?? window.exports?.['pdfjs-dist/build/pdf'];
				if (!lib) {
					reject(new Error('pdf.js did not load'));
					return;
				}
				lib.GlobalWorkerOptions.workerSrc = `${assetBase}pdf.worker.min.js`;
				resolve(lib);
			};
			script.onerror = () => {
				pdfJsPromise = null;
				reject(new Error('pdf.js not available'));
			};
			document.head.appendChild(script);
		});
	}
	return pdfJsPromise;
};

const styleId = 'oaklin-pdf-viewer-style';
const addStyle = () => {
	if (document.getElementById(styleId)) return;
	const style = document.createElement('style');
	style.id = styleId;
	style.textContent = `
		.oaklin-pdf { margin: 8px 0 16px; max-width: 640px; }
		.oaklin-pdf-page { position: relative; overflow: auto; max-height: 75vh; border-radius: 10px;
			border: 1px solid rgba(128,128,128,.35); box-shadow: 0 2px 6px rgba(0,0,0,.15); background: #fff; touch-action: pan-x pan-y pinch-zoom; }
		.oaklin-pdf-page img, .oaklin-pdf-page canvas { display: block; }
		.oaklin-pdf-sheet { position: relative; margin: 0 auto; }
		.oaklin-pdf-bar { display: flex; align-items: center; gap: 6px; margin-top: 6px; flex-wrap: wrap; font-size: 0.9em; }
		.oaklin-pdf-bar button { border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; border-radius: 16px;
			min-width: 36px; height: 32px; padding: 0 10px; font-size: 1em; }
		.oaklin-pdf-bar button:disabled { opacity: .35; }
		.oaklin-pdf-bar .oaklin-pdf-label { flex: 1; text-align: center; opacity: .8; }
		.oaklin-pdf-toggle { border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; border-radius: 16px;
			height: 32px; padding: 0 12px; font-size: 0.9em; margin-bottom: 6px; }
		.oaklin-pdf-body[hidden] { display: none; }
		.oaklin-pdf-message { padding: 10px; font-size: 0.9em; opacity: .8; }
		.oaklin-pdf .textLayer { position: absolute; left: 0; top: 0; right: 0; bottom: 0; overflow: hidden; opacity: 0.25; line-height: 1; }
		.oaklin-pdf .textLayer span, .oaklin-pdf .textLayer br { color: transparent; position: absolute; white-space: pre; cursor: text; transform-origin: 0% 0%; }
		.oaklin-pdf .textLayer ::selection { background: rgb(0, 100, 255); }
		.oaklin-pdf .textLayer.searching { opacity: 1; }
		.oaklin-pdf .textLayer mark { background: rgba(242, 196, 107, 0.55); color: transparent; border-radius: 2px; }
		.oaklin-pdf .textLayer mark.current { background: rgba(168, 106, 53, 0.6); }
		.oaklin-pdf-search { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
		.oaklin-pdf-search[hidden] { display: none; }
		.oaklin-pdf-search input { flex: 1; min-width: 0; height: 32px; border-radius: 16px; border: 1.5px solid currentColor; padding: 0 12px;
			background: transparent; color: inherit; font-size: 1em; }
		.oaklin-pdf-search button { border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit; border-radius: 16px;
			min-width: 36px; height: 32px; font-size: 1em; }
		.oaklin-pdf-search button:disabled { opacity: .35; }
		.oaklin-pdf-search .oaklin-pdf-count { white-space: nowrap; font-size: 0.9em; opacity: .8; }
		.oaklin-pdf-bar button.active { background: rgba(128,128,128,.25); }
	`;
	document.head.appendChild(style);
};

const button = (label: string, title: string) => {
	const element = document.createElement('button');
	element.type = 'button';
	element.textContent = label;
	element.title = title;
	element.setAttribute('aria-label', title);
	return element;
};

const createViewer = (link: HTMLAnchorElement, data: PdfPreviewData) => {
	addStyle();
	const root = document.createElement('div');
	root.className = 'oaklin-pdf';

	const pageBox = document.createElement('div');
	pageBox.className = 'oaklin-pdf-page';
	const preview = document.createElement('img');
	preview.src = data.dataUrl;
	preview.alt = link.textContent ?? 'PDF';
	preview.style.width = '100%';
	pageBox.appendChild(preview);

	const bar = document.createElement('div');
	bar.className = 'oaklin-pdf-bar';
	const previous = button('‹', 'Vorherige Seite');
	const label = document.createElement('span');
	label.className = 'oaklin-pdf-label';
	const next = button('›', 'Nächste Seite');
	const zoomOut = button('−', 'Verkleinern');
	const zoomIn = button('+', 'Vergrößern');
	const searchToggle = button('🔍', 'Im PDF suchen');
	const open = button('Öffnen', 'Im PDF-Programm öffnen');
	bar.append(previous, label, next, zoomOut, zoomIn, searchToggle, open);

	const searchRow = document.createElement('div');
	searchRow.className = 'oaklin-pdf-search';
	searchRow.hidden = true;
	const searchInput = document.createElement('input');
	searchInput.type = 'search';
	searchInput.placeholder = 'Suchen …';
	searchInput.setAttribute('aria-label', 'Im PDF suchen');
	const searchCount = document.createElement('span');
	searchCount.className = 'oaklin-pdf-count';
	const searchPrevious = button('▲', 'Vorheriger Treffer');
	const searchNext = button('▼', 'Nächster Treffer');
	searchRow.append(searchInput, searchCount, searchPrevious, searchNext);

	const toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = 'oaklin-pdf-toggle';
	const body = document.createElement('div');
	body.className = 'oaklin-pdf-body';
	body.append(pageBox, bar, searchRow);
	root.append(toggle, body);
	link.insertAdjacentElement('afterend', root);

	let isShown = false;
	const setShown = (shown: boolean) => {
		isShown = shown;
		body.hidden = !shown;
		toggle.textContent = shown ? '▾ Vorschau ausblenden' : '▸ Vorschau anzeigen';
		toggle.setAttribute('aria-expanded', `${shown}`);
	};
	toggle.addEventListener('click', () => setShown(!isShown));
	setShown(data.shown !== false);

	let pageNumber = 1;
	let pageCount = data.pages || 1;
	let zoomIndex = 0;
	let pdf: PdfDocument|null = null;
	let loading: Promise<PdfDocument|null>|null = null;
	let renderId = 0;
	let query = '';
	let matches: { page: number; index: number }[] = [];
	let matchIndex = -1;
	let pageTexts: string[][]|null = null;

	const updateBar = () => {
		label.textContent = `Seite ${pageNumber} / ${pageCount}`;
		previous.disabled = pageNumber <= 1;
		next.disabled = pageNumber >= pageCount;
		zoomOut.disabled = zoomIndex === 0;
		zoomIn.disabled = zoomIndex === zoomLevels.length - 1;
	};

	const showMessage = (text: string) => {
		const message = document.createElement('div');
		message.className = 'oaklin-pdf-message';
		message.textContent = text;
		pageBox.appendChild(message);
	};

	const loadDocument = () => {
		if (!loading) {
			loading = (async () => {
				try {
					const lib = await loadPdfJs();
					pdf = await lib.getDocument({ url: data.fileUrl, standardFontDataUrl: `${assetBase}standard_fonts/`, isEvalSupported: false }).promise;
					pageCount = pdf.numPages;
					updateBar();
					return pdf;
				} catch (error) {
					loading = null;
					showMessage(`Das PDF lässt sich hier nicht anzeigen (${(error as Error).message}). „Öffnen“ zeigt es im PDF-Programm.`);
					return null;
				}
			})();
		}
		return loading;
	};

	const renderPage = async () => {
		const documentToRender = await loadDocument();
		if (!documentToRender) return;
		const id = ++renderId;
		const page = await documentToRender.getPage(pageNumber);
		const fitScale = Math.max(0.1, (pageBox.clientWidth - 2) / page.getViewport({ scale: 1 }).width);
		const viewport = page.getViewport({ scale: fitScale * zoomLevels[zoomIndex] });
		const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);

		const sheet = document.createElement('div');
		sheet.className = 'oaklin-pdf-sheet';
		sheet.style.width = `${Math.floor(viewport.width)}px`;
		sheet.style.height = `${Math.floor(viewport.height)}px`;

		const canvas = document.createElement('canvas');
		canvas.width = Math.floor(viewport.width * pixelRatio);
		canvas.height = Math.floor(viewport.height * pixelRatio);
		canvas.style.width = `${Math.floor(viewport.width)}px`;
		canvas.style.height = `${Math.floor(viewport.height)}px`;
		sheet.appendChild(canvas);

		const textLayer = document.createElement('div');
		textLayer.className = 'textLayer';
		sheet.appendChild(textLayer);

		const context = canvas.getContext('2d');
		if (!context) return;
		await page.render({
			canvasContext: context,
			viewport,
			transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : undefined,
		}).promise;
		if (id !== renderId) return;

		pageBox.replaceChildren(sheet);
		pageBox.scrollTop = 0;
		try {
			const textContent = await page.getTextContent();
			const lib = await loadPdfJs();
			const textDivs: HTMLElement[] = [];
			await lib.renderTextLayer({ textContent, container: textLayer, viewport, textDivs }).promise;
			if (id === renderId) highlight(textLayer, textDivs);
		} catch {
			// Selecting text is optional
		}
	};

	const occurrences = (text: string) => {
		if (!query) return 0;
		let count = 0;
		let position = text.toLowerCase().indexOf(query);
		while (position >= 0) {
			count++;
			position = text.toLowerCase().indexOf(query, position + query.length);
		}
		return count;
	};

	const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

	const highlight = (textLayer: HTMLElement, textDivs: HTMLElement[]) => {
		textLayer.classList.toggle('searching', !!query);
		if (!query) return;
		const current = matches[matchIndex];
		let counter = 0;
		let currentMark: HTMLElement|null = null;
		for (const div of textDivs) {
			const text = div.textContent ?? '';
			if (!occurrences(text)) continue;
			const lower = text.toLowerCase();
			let html = '';
			let last = 0;
			let position = lower.indexOf(query);
			while (position >= 0) {
				const isCurrent = !!current && current.page === pageNumber && current.index === counter;
				html += `${escapeHtml(text.slice(last, position))}<mark${isCurrent ? ' class="current"' : ''}>${escapeHtml(text.slice(position, position + query.length))}</mark>`;
				last = position + query.length;
				counter++;
				position = lower.indexOf(query, last);
			}
			div.innerHTML = html + escapeHtml(text.slice(last));
			currentMark = currentMark ?? div.querySelector<HTMLElement>('mark.current');
		}
		currentMark?.scrollIntoView({ block: 'center', inline: 'center' });
	};

	const updateSearchBar = () => {
		searchPrevious.disabled = matches.length < 2;
		searchNext.disabled = matches.length < 2;
		if (!query) searchCount.textContent = '';
		else if (pageTexts && pageTexts.every(items => !items.join('').trim())) searchCount.textContent = 'kein Text (Scan)';
		else searchCount.textContent = matches.length ? `${matchIndex + 1} von ${matches.length}` : 'keine Treffer';
	};

	const loadPageTexts = async (documentToSearch: PdfDocument) => {
		if (pageTexts) return pageTexts;
		const texts: string[][] = [];
		for (let i = 1; i <= documentToSearch.numPages; i++) {
			const content = await (await documentToSearch.getPage(i)).getTextContent() as { items: { str?: string }[] };
			texts.push(content.items.map(item => item.str ?? ''));
		}
		pageTexts = texts;
		return texts;
	};

	const showMatch = (index: number) => {
		if (!matches.length) {
			matchIndex = -1;
			updateSearchBar();
			void renderPage();
			return;
		}
		matchIndex = (index + matches.length) % matches.length;
		pageNumber = matches[matchIndex].page;
		updateBar();
		updateSearchBar();
		void renderPage();
	};

	const runSearch = async () => {
		const documentToSearch = await loadDocument();
		if (!documentToSearch) return;
		const texts = await loadPageTexts(documentToSearch);
		query = searchInput.value.trim().toLowerCase();
		matches = [];
		if (query.length >= 2) {
			texts.forEach((items, pageIndex) => {
				let index = 0;
				for (const item of items) {
					const count = occurrences(item);
					for (let i = 0; i < count; i++) matches.push({ page: pageIndex + 1, index: index++ });
				}
			});
		} else {
			query = '';
		}
		const firstOnOrAfter = matches.findIndex(match => match.page >= pageNumber);
		showMatch(firstOnOrAfter >= 0 ? firstOnOrAfter : 0);
	};

	let searchTimer: ReturnType<typeof setTimeout>|null = null;
	searchInput.addEventListener('input', () => {
		if (searchTimer) clearTimeout(searchTimer);
		searchTimer = setTimeout(() => { void runSearch(); }, 350);
	});
	searchInput.addEventListener('keydown', event => {
		if (event.key === 'Enter') showMatch(matchIndex + 1);
	});
	searchNext.addEventListener('click', () => showMatch(matchIndex + 1));
	searchPrevious.addEventListener('click', () => showMatch(matchIndex - 1));
	searchToggle.addEventListener('click', () => {
		searchRow.hidden = !searchRow.hidden;
		searchToggle.classList.toggle('active', !searchRow.hidden);
		if (!searchRow.hidden) {
			searchInput.focus();
			void loadDocument();
		} else if (query) {
			searchInput.value = '';
			query = '';
			matches = [];
			matchIndex = -1;
			updateSearchBar();
			void renderPage();
		}
	});
	updateSearchBar();

	const goTo = (target: number) => {
		pageNumber = Math.max(1, Math.min(pageCount, target));
		updateBar();
		void renderPage();
	};

	previous.addEventListener('click', () => goTo(pageNumber - 1));
	next.addEventListener('click', () => goTo(pageNumber + 1));
	zoomIn.addEventListener('click', () => {
		zoomIndex = Math.min(zoomLevels.length - 1, zoomIndex + 1);
		updateBar();
		void renderPage();
	});
	zoomOut.addEventListener('click', () => {
		zoomIndex = Math.max(0, zoomIndex - 1);
		updateBar();
		void renderPage();
	});
	open.addEventListener('click', () => link.click());
	preview.addEventListener('click', () => { void renderPage(); });

	// Swiping turns pages as long as the page is not zoomed in (then swiping scrolls)
	let touchStartX: number|null = null;
	let touchStartY = 0;
	pageBox.addEventListener('touchstart', event => {
		if (event.touches.length !== 1 || zoomIndex !== 0) {
			touchStartX = null;
			return;
		}
		touchStartX = event.touches[0].clientX;
		touchStartY = event.touches[0].clientY;
	}, { passive: true });
	pageBox.addEventListener('touchend', event => {
		if (touchStartX === null) return;
		const dx = event.changedTouches[0].clientX - touchStartX;
		const dy = event.changedTouches[0].clientY - touchStartY;
		touchStartX = null;
		if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		goTo(dx < 0 ? pageNumber + 1 : pageNumber - 1);
	}, { passive: true });

	updateBar();
};

const pdfLinks = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-resource-id]'))
	.filter(link => !!link.querySelector('.resource-icon.fa-file-pdf') || /\.pdf\s*$/i.test(link.textContent ?? ''));

const setupPdfViewers = () => {
	const requestViewers = () => {
		for (const link of pdfLinks()) {
			const id = link.getAttribute('data-resource-id');
			// A re-rendered note has new link elements, which ask again (the first page is cached by then)
			if (!id || link.dataset.oaklinPdf) continue;
			link.dataset.oaklinPdf = 'requested';
			window.joplinPostMessage_?.(`oaklinPdf:${id}`, {});
		}
	};

	window.oaklinShowPdfPreview = (resourceId, data) => {
		for (const link of pdfLinks()) {
			if (link.getAttribute('data-resource-id') !== resourceId || link.dataset.oaklinPdf === 'shown') continue;
			link.dataset.oaklinPdf = 'shown';
			createViewer(link, data);
		}
	};

	requestViewers();
	new MutationObserver(() => requestViewers()).observe(document.body, { childList: true, subtree: true });
};

export default setupPdfViewers;
