import BaseItem from '@joplin/lib/models/BaseItem';
import Setting from '@joplin/lib/models/Setting';
import shim from '@joplin/lib/shim';
import Logger from '@joplin/utils/Logger';
import { reg } from '@joplin/lib/registry';

const logger = Logger.create('oaklin/syncWatcher');

// A few minutes of tolerance for devices whose clocks are slightly off
const toleranceMs = 5 * 60 * 1000;
let lastWarningCount = -1;
let dialogOpen = false;

// Joplin uploads the most recently changed items first. If an item's update time lies in the future, it is
// considered changed on every sync and the upload stops early without an error, so newer changes never go out.
export const checkSyncHealth = async () => {
	const syncTarget = Setting.value('sync.target');
	if (!syncTarget || dialogOpen) return;

	const now = Date.now() + toleranceMs;
	const count = await BaseItem.oaklinFutureDatedCount(syncTarget, now);
	if (!count) {
		lastWarningCount = -1;
		return;
	}
	if (count === lastWarningCount) return;
	lastWarningCount = count;
	logger.warn(`${count} items have an update time in the future`);

	dialogOpen = true;
	try {
		const answer = await shim.showMessageBox(
			`${count} Einträge haben einen Änderungszeitpunkt in der Zukunft. Dadurch bricht die Synchronisation jedes Mal vorzeitig ab und neue Änderungen werden nicht übertragen.\n\n„Reparieren“ markiert diese Einträge als bereits synchronisiert. Ihr Inhalt bleibt unverändert, danach läuft die Synchronisation wieder vollständig durch.`,
			{ title: 'Sync-Problem erkannt', buttons: ['Reparieren', 'Später'], cancelId: 1 },
		);
		if (answer !== 0) return;
		await BaseItem.oaklinMarkFutureDatedSynced(syncTarget, now);
		lastWarningCount = -1;
		logger.info('Marked future-dated items as synchronised');
		void reg.scheduleSync(0);
	} finally {
		dialogOpen = false;
	}
};
