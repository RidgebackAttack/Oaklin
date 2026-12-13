import CommandService from '@joplin/lib/services/CommandService';
import NavService from '@joplin/lib/services/NavService';
import { openTemplatePicker } from './noteTemplates';

// Oaklin: actions of the launcher shortcuts (res/xml/oaklin_shortcuts.xml)
const prefix = 'joplin://oaklin/';

export const isOaklinShortcutUrl = (url: string) => url.startsWith(prefix);

export const runOaklinShortcut = async (url: string) => {
	const action = url.slice(prefix.length).split(/[?#/]/)[0];
	if (action === 'new-note') await CommandService.instance().execute('newNote', '', false);
	else if (action === 'new-todo') await CommandService.instance().execute('newNote', '', true);
	else if (action === 'from-template') openTemplatePicker(null);
	else if (action === 'map') await NavService.go('OaklinMap', { folderId: '' });
};
