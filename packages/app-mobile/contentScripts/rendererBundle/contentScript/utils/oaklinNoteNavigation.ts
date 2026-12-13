// Oaklin: links to the previous and next note at the end of the note, see NoteBodyViewer

interface Neighbour {
	title: string;
}

export interface NoteNavigationData {
	previous: Neighbour|null;
	next: Neighbour|null;
}

interface NavigationWindow extends Window {
	joplinPostMessage_?: (message: string, args: unknown)=> void;
	oaklinSetNoteNavigation?: (data: NoteNavigationData|null)=> void;
}

declare const window: NavigationWindow;

const elementId = 'oaklin-note-navigation';
const styleId = 'oaklin-note-navigation-style';

const addStyle = () => {
	if (document.getElementById(styleId)) return;
	const style = document.createElement('style');
	style.id = styleId;
	style.textContent = `
		#${elementId} { display: flex; gap: 10px; margin: 28px 0 8px; padding-top: 14px; border-top: 1px solid rgba(128,128,128,.3); }
		#${elementId} button { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 14px;
			border: 1px solid rgba(128,128,128,.35); background: rgba(128,128,128,.06); color: inherit; font: inherit; text-align: left; }
		#${elementId} button.next { text-align: right; align-items: flex-end; }
		#${elementId} .oaklin-nav-direction { font-size: .8em; opacity: .7; }
		#${elementId} .oaklin-nav-title { font-weight: bold; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		#${elementId} .oaklin-nav-spacer { flex: 1; }
	`;
	document.head.appendChild(style);
};

const link = (direction: 'previous'|'next', neighbour: Neighbour) => {
	const element = document.createElement('button');
	element.type = 'button';
	element.className = direction;
	const label = document.createElement('span');
	label.className = 'oaklin-nav-direction';
	label.textContent = direction === 'previous' ? '‹ Vorherige Notiz' : 'Nächste Notiz ›';
	const title = document.createElement('span');
	title.className = 'oaklin-nav-title';
	title.textContent = neighbour.title;
	element.append(label, title);
	element.addEventListener('click', () => window.joplinPostMessage_?.(`oaklinNav:${direction}`, {}));
	return element;
};

let current: NoteNavigationData|null = null;

const render = () => {
	document.getElementById(elementId)?.remove();
	if (!current || (!current.previous && !current.next)) return;
	addStyle();
	const nav = document.createElement('nav');
	nav.id = elementId;
	nav.setAttribute('aria-label', 'Notizen blättern');
	const spacer = () => {
		const element = document.createElement('span');
		element.className = 'oaklin-nav-spacer';
		return element;
	};
	nav.append(current.previous ? link('previous', current.previous) : spacer(), current.next ? link('next', current.next) : spacer());
	const container = document.getElementById('joplin-container-content');
	if (container?.parentElement) container.insertAdjacentElement('afterend', nav);
	else document.body.appendChild(nav);
};

// Defined when the viewer loads, so that data sent before the first render is not lost
window.oaklinSetNoteNavigation = data => {
	current = data;
	if (document.body) render();
};

// Swiping left opens the next note, swiping right the previous one. Swipes that start on something that scrolls or
// swipes sideways itself (PDF viewer, tables, code, formulas, form fields) or close to the screen edges are ignored.
const edgeMargin = 28;
const ownGestureSelector = '.oaklin-pdf, table, pre, code, .katex-display, input, textarea, select, [contenteditable="true"]';

const scrollsSideways = (target: Element|null) => {
	for (let element = target; element && element !== document.body; element = element.parentElement) {
		if (element.scrollWidth > element.clientWidth + 2) {
			const overflow = getComputedStyle(element).overflowX;
			if (overflow === 'auto' || overflow === 'scroll') return true;
		}
	}
	return false;
};

let swipeStart: { x: number; y: number; time: number }|null = null;

const onTouchStart = (event: TouchEvent) => {
	swipeStart = null;
	if (event.touches.length !== 1 || !current || (!current.previous && !current.next)) return;
	const touch = event.touches[0];
	if (touch.clientX < edgeMargin || touch.clientX > window.innerWidth - edgeMargin) return;
	const target = event.target instanceof Element ? event.target : null;
	if (target?.closest(ownGestureSelector) || scrollsSideways(target)) return;
	swipeStart = { x: touch.clientX, y: touch.clientY, time: Date.now() };
};

const onTouchEnd = (event: TouchEvent) => {
	const start = swipeStart;
	swipeStart = null;
	if (!start || !current || event.changedTouches.length !== 1) return;
	const touch = event.changedTouches[0];
	const dx = touch.clientX - start.x;
	const dy = touch.clientY - start.y;
	if (Date.now() - start.time > 700 || Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 2.5) return;
	if (window.getSelection()?.toString()) return;
	const direction = dx < 0 ? 'next' : 'previous';
	if (!current[direction]) return;
	window.joplinPostMessage_?.(`oaklinNav:${direction}`, {});
};

let swipeListening = false;

const setupNoteNavigation = () => {
	render();
	if (!swipeListening) {
		swipeListening = true;
		document.addEventListener('touchstart', onTouchStart, { passive: true });
		document.addEventListener('touchend', onTouchEnd, { passive: true });
		document.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });
	}
};

export default setupNoteNavigation;
