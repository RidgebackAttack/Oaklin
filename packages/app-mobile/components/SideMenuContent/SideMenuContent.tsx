import * as React from 'react';
import { useMemo, useEffect, useCallback, useContext, useState } from 'react';
import { Easing, Animated, Text, StyleSheet, ScrollView, View, TouchableOpacity } from 'react-native';
import { SvgXml } from 'react-native-svg';
import oaklinLogoSvg, { oaklinHillsSvg, oaklinHillsNightSvg, oaklinLogoNightSvg } from './oaklinLogoSvg';
import { ThemeAppearance } from '@joplin/lib/themes/type';
import { Dispatch } from 'redux';
import { connect } from 'react-redux';
import Folder from '@joplin/lib/models/Folder';
import Synchronizer, { type ProgressReport } from '@joplin/lib/Synchronizer';
import { _ } from '@joplin/lib/locale';
import { themeStyle } from '../global-style';
import { buildFolderTree, isFolderSelected, renderFolders } from '@joplin/lib/components/shared/side-menu-shared';
import { FolderEntity, FolderIconType } from '@joplin/lib/services/database/types';
import { AppState } from '../../utils/types';
import Setting from '@joplin/lib/models/Setting';
import { reg } from '@joplin/lib/registry';
import { ProfileConfig } from '@joplin/lib/services/profileConfig/types';
import { getTrashFolderId } from '@joplin/lib/services/trash';
import restoreItems from '@joplin/lib/services/trash/restoreItems';
import emptyTrash from '@joplin/lib/services/trash/emptyTrash';
import { ModelType } from '@joplin/lib/BaseModel';
import { DialogContext } from '../DialogManager';
import { StateDecryptionWorker, StateResourceFetcher } from '@joplin/lib/reducer';
import getConflictFolderId from '@joplin/lib/models/utils/getConflictFolderId';
import { substrWithEllipsis } from '@joplin/lib/string-utils';
import BottomDrawerMenu, { MenuOption, MenuOptionStyle } from '../BottomDrawerMenu';
import { MenuAlignment } from '../BottomDrawer';
import FolderItem from './FolderItem';
import { ALL_NOTES_FILTER_ID } from '@joplin/lib/reserved-ids';
import SidebarIcon from './SidebarIcon';
import SideMenuItem, { ToggleState } from './SideMenuItem';
import BottomPanelActions from './BottomPanelActions';
import ProfileChip from '../oaklin/ProfileChip';
import { recentNotes, RecentNote } from '../../utils/oaklin/recentNotes';
import { activateSequence } from '../../utils/oaklin/noteSequence';
import NavService from '@joplin/lib/services/NavService';
import isNoteLockEnabled from '@joplin/lib/services/noteLock/isNoteLockEnabled';
import { NoteLockPrompts } from '@joplin/lib/services/noteLock/noteLockPrompts';
import { folderTreeNoteIds, promptAndBulkSetNoteLockState } from '@joplin/lib/services/noteLock/bulkSetNoteLockState';
import folderInfoText from '../../utils/oaklin/folderInfoText';
import { makeFolderOffline } from '../../utils/oaklin/offlineFolder';
import { AttachmentMode, attachmentModeLabels, cleanUpAttachments, effectiveAttachmentMode, folderIdsInTree, ownAttachmentMode, setOwnAttachmentMode } from '../../utils/oaklin/attachmentModes';

interface Props {
	syncStarted: boolean;
	themeId: number;
	dispatch: Dispatch;
	collapsedFolderIds: string[];
	syncReport: ProgressReport;
	decryptionWorker: StateDecryptionWorker;
	resourceFetcher: StateResourceFetcher;
	syncOnlyOverWifi: boolean;
	isOnMobileData: boolean;
	notesParentType: string;
	folders: FolderEntity[];
	profileConfig: ProfileConfig;
	inboxJopId: string;
	selectedFolderIds: string[];
	selectedSmartFilterId: string;
	recentNoteEntries: unknown[];
}

const syncIconRotationValue = new Animated.Value(0);

const syncIconRotation = syncIconRotationValue.interpolate({
	inputRange: [0, 1],
	outputRange: ['0deg', '360deg'],
});

let syncIconAnimation: Animated.CompositeAnimation|null = null;

const useStyles = (themeId: number) => {
	return useMemo(() => {
		const theme = themeStyle(themeId);

		const sidebarIconStyle = {
			color: theme.color,
		};

		const styles = StyleSheet.create({
			menu: {
				flex: 1,
				backgroundColor: theme.sideMenuBackgroundColor ?? theme.backgroundColor,
			},
			logo: {
				marginTop: theme.marginSmall,
				marginLeft: theme.marginLeft,
				marginRight: theme.marginRight,
				paddingBottom: theme.marginMedium,
				borderBottomWidth: 1,
				borderBottomColor: theme.dividerColor,
			},
			syncStatus: {
				paddingLeft: theme.marginLeft,
				paddingRight: theme.marginRight,
				color: theme.colorFaded,
				fontSize: theme.fontSizeSmaller,
				flex: 0,
			},
			sidebarIcon: sidebarIconStyle,
			recentNote: {
				paddingLeft: theme.marginLeft + 34,
				paddingRight: theme.marginRight,
				paddingVertical: 5,
			},
			recentNoteText: {
				color: theme.color3 ?? theme.colorFaded,
				fontSize: theme.fontSize - 1,
				fontFamily: theme.appFontFamily,
			},
			divider: {
				marginTop: theme.marginSmall,
				marginBottom: theme.marginSmall,
				flex: -1,
				borderBottomWidth: 1,
				borderBottomColor: theme.dividerColor,
			},
		});

		return styles;
	}, [themeId]);
};


const SideMenuContentComponent = (props: Props) => {
	const alwaysShowFolderIcons = useMemo(() => {
		return Folder.shouldShowFolderIcons(props.folders);
	}, [props.folders]);
	const styles_ = useStyles(props.themeId);
	const [recentExpanded, setRecentExpanded] = useState(true);
	const [recentNotesList, setRecentNotesList] = useState<RecentNote[]>([]);

	useEffect(() => {
		let cancelled = false;
		void recentNotes(3).then(notes => {
			if (!cancelled) setRecentNotesList(notes);
		});
		return () => {
			cancelled = true;
		};
	}, [props.recentNoteEntries, props.folders]);

	useEffect(() => {
		if (props.syncStarted) {
			syncIconAnimation = Animated.loop(
				Animated.timing(syncIconRotationValue, {
					toValue: 1,
					duration: 3000,
					easing: Easing.linear,
					useNativeDriver: false,
				}),
			);

			syncIconAnimation.start();
		} else {
			if (syncIconAnimation) syncIconAnimation.stop();
			syncIconAnimation = null;
		}
	}, [props.syncStarted]);

	const dialogs = useContext(DialogContext);

	const folder_press = (folder: FolderEntity) => {
		props.dispatch({ type: 'SIDE_MENU_CLOSE' });

		const key = folder.id === ALL_NOTES_FILTER_ID ? 'smartFilterId' : 'folderId';
		props.dispatch({
			type: 'NAV_GO',
			routeName: 'Notes',
			[key]: folder.id,
		});
	};

	const [folderMenuVisible, setFolderMenuVisible] = useState(false);
	const [folderMenuTitle, setFolderMenuTitle] = useState('');
	const [folderMenuOptions, setFolderMenuOptions] = useState<MenuOption[]>([]);
	const folder_longPress = async (folderOrAll: FolderEntity | string) => {
		if (folderOrAll === 'all') return;

		const folder = folderOrAll as FolderEntity;

		const menuItems: MenuOption[] = [];

		if (folder && folder.id === getConflictFolderId()) return;
		if (folder && folder.id === ALL_NOTES_FILTER_ID) return;

		if (folder && folder.id === getTrashFolderId()) {
			menuItems.push({
				title: _('Empty trash'),
				icon: 'material delete-outline',
				onPress: async () => {
					dialogs.prompt('', _('This will permanently delete all items in the trash. Continue?'), [
						{
							text: _('Cancel'),
							onPress: () => { },
							style: 'cancel',
						},
						{
							text: _('Empty trash'),
							onPress: async () => {
								await emptyTrash();
							},
						},
					]);
				},
				style: MenuOptionStyle.Destructive,
			});

		} else if (folder && !!folder.deleted_time) {
			menuItems.push({
				title: _('Restore'),
				icon: 'material delete-off-outline',
				onPress: async () => {
					await restoreItems(ModelType.Folder, [folder.id]);
				},
			});
		} else {
			const generateFolderDeletion = () => {
				const folderDeletion = (message: string) => {
					dialogs.prompt('', message, [
						{
							text: _('Cancel'),
							onPress: () => { },
							style: 'cancel',
						},
						{
							text: _('OK'),
							onPress: () => {
								void Folder.delete(folder.id, { toTrash: true, sourceDescription: 'side-menu-content (long-press)' });
							},
						},
					]);
				};

				if (folder.id === props.inboxJopId) {
					return folderDeletion(
						_('Delete the Inbox notebook?\n\nIf you delete the inbox notebook, any email that\'s recently been sent to it may be lost.'),
					);
				}
				return folderDeletion(_('Move notebook "%s" to the trash?\n\nAll notes and sub-notebooks within this notebook will also be moved to the trash.', substrWithEllipsis(folder.title, 0, 32)));
			};

			const deleteButton: MenuOption = {
				title: _('Delete'),
				onPress: generateFolderDeletion,
				icon: 'material delete-outline',
				style: MenuOptionStyle.Destructive,
			};
			const editButton: MenuOption = {
				title: _('Edit'),
				icon: 'material file-edit-outline',
				onPress: () => {
					props.dispatch({ type: 'SIDE_MENU_CLOSE' });

					props.dispatch({
						type: 'NAV_GO',
						routeName: 'Folder',
						folderId: folder.id,
					});
				},
			};

			const infoButton: MenuOption = {
				title: 'Info',
				icon: 'material information-outline',
				onPress: async () => {
					dialogs.prompt(folder.title, await folderInfoText(folder.id), [{ text: _('OK'), onPress: () => {} }]);
				},
			};

			const attachmentsButton: MenuOption = {
				title: 'Anhänge',
				icon: 'material paperclip',
				onPress: async () => {
					const own = ownAttachmentMode(folder.id);
					const effective = await effectiveAttachmentMode(folder.id);
					const current = own ? attachmentModeLabels[own] : `Standard: ${attachmentModeLabels[effective]}`;
					const modeChoice = (mode: AttachmentMode) => ({ text: `${own === mode ? '✓ ' : ''}${attachmentModeLabels[mode]}`, id: mode as string });
					const choice = await dialogs.showMenu(`Anhänge (${current})`, [
						modeChoice('always'),
						modeChoice('auto'),
						modeChoice('manual'),
						{ text: `${own ? '' : '✓ '}Standard wie in den Einstellungen`, id: 'default' },
						{ text: 'Jetzt vom Gerät entfernen', id: 'cleanup' },
					]);
					if (!choice) return;
					if (choice === 'cleanup') {
						const count = await cleanUpAttachments(await folderIdsInTree(folder.id), true);
						const message = count
							? `${count} Anhänge vom Gerät entfernt. Auf dem Server bleiben sie erhalten und werden bei Bedarf wieder geladen.`
							: 'Nichts zu entfernen. Das geht nur bei „Beim Öffnen laden“ oder „Nur auf Tipp laden“ und nur für Anhänge, die schon hochgeladen sind.';
						dialogs.prompt('Anhänge', message, [{ text: _('OK'), onPress: () => {} }]);
					} else {
						setOwnAttachmentMode(folder.id, choice === 'default' ? null : choice as AttachmentMode);
					}
				},
			};

			const offlineButton: MenuOption = {
				title: 'Offline verfügbar machen',
				icon: 'material cloud-download-outline',
				onPress: async () => {
					const count = await makeFolderOffline(folder.id);
					const message = count
						? `${count} Anhänge werden jetzt heruntergeladen. Den Fortschritt siehst du unter „Info“. Sie bleiben mindestens 7 Tage auf dem Gerät, auch bei „Beim Öffnen laden“ oder „Nur auf Tipp laden“.`
						: 'Dieses Notizbuch hat keine Anhänge.';
					dialogs.prompt('Offline verfügbar', message, [{ text: _('OK'), onPress: () => {} }]);
				},
			};

			const mapButton: MenuOption = {
				title: 'Karte',
				icon: 'material map-outline',
				onPress: () => {
					props.dispatch({ type: 'SIDE_MENU_CLOSE' });
					void NavService.go('OaklinMap', { folderId: folder.id });
				},
			};

			menuItems.push(editButton, infoButton, mapButton, attachmentsButton, offlineButton);
			if (isNoteLockEnabled()) {
				const noteLockPrompts: NoteLockPrompts = {
					promptPassword: label => dialogs.promptForText(label, '', true),
					goToNoteLockSetup: () => {
						props.dispatch({ type: 'SIDE_MENU_CLOSE' });
						void NavService.go('Config', { sectionName: 'noteLock' });
					},
				};
				const noteLockButton = (isLocked: boolean): MenuOption => ({
					title: isLocked ? _('Lock all notes') : _('Remove lock from all notes'),
					icon: isLocked ? 'material lock-outline' : 'material lock-open-outline',
					onPress: async () => {
						await promptAndBulkSetNoteLockState(await folderTreeNoteIds(folder.id), isLocked, noteLockPrompts, props.dispatch, { wholeNotebook: true });
					},
				});
				menuItems.push(noteLockButton(true), noteLockButton(false));
			}
			menuItems.push(deleteButton);
		}

		setFolderMenuOptions(menuItems);
		setFolderMenuTitle(_('Notebook: %s', folder.title));
		setFolderMenuVisible(true);
	};

	const folder_togglePress = (folder: FolderEntity) => {
		props.dispatch({
			type: 'FOLDER_TOGGLE',
			id: folder.id,
		});
	};

	const performSync = useCallback(async () => {
		const action = props.syncStarted ? 'cancel' : 'start';

		if (!Setting.value('sync.target')) {
			props.dispatch({
				type: 'SIDE_MENU_CLOSE',
			});

			props.dispatch({
				type: 'SYNC_WIZARD_VISIBLE_CHANGE',
				visible: true,
			});

			return 'init';
		}

		if (!(await reg.syncTarget().isAuthenticated())) {
			if (reg.syncTarget().authRouteName()) {
				props.dispatch({
					type: 'NAV_GO',
					routeName: reg.syncTarget().authRouteName(),
				});
				return 'auth';
			}

			reg.logger().error('Not authenticated with sync target - please check your credentials.');
			return 'error';
		}

		let sync = null;
		try {
			sync = await reg.syncTarget().synchronizer();
		} catch (error) {
			reg.logger().error('Could not initialise synchroniser: ');
			reg.logger().error(error);
			error.message = `Could not initialise synchroniser: ${error.message}`;
			props.dispatch({
				type: 'SYNC_REPORT_UPDATE',
				report: { errors: [error] },
			});
			return 'error';
		}

		if (action === 'cancel') {
			void sync.cancel();
			return 'cancel';
		} else {
			void reg.scheduleSync(0);
			return 'sync';
		}
	}, [props.syncStarted, props.dispatch]);

	const synchronize_press = useCallback(async () => {
		const actionDone = await performSync();
		if (actionDone === 'auth') props.dispatch({ type: 'SIDE_MENU_CLOSE' });
	}, [performSync, props.dispatch]);


	const renderFolderItem = (folder: FolderEntity, hasChildren: boolean, depth: number) => {
		let selected;
		if (props.notesParentType === 'Folder') {
			selected = isFolderSelected(folder, {
				selectedFolderIds: props.selectedFolderIds,
				notesParentType: props.notesParentType,
			});
		} else {
			selected = props.notesParentType === 'SmartFilter' && props.selectedSmartFilterId === folder.id;
		}

		return <FolderItem
			key={`folder-item-${folder.id}`}
			themeId={props.themeId}
			hasChildren={hasChildren}
			depth={depth}
			collapsed={props.collapsedFolderIds.includes(folder.id)}
			selected={selected}
			folder={folder}
			alwaysShowFolderIcons={alwaysShowFolderIcons}
			onPress={folder_press}
			onLongPress={folder_longPress}
			onTogglePress={folder_togglePress}
		/>;
	};

	type SidebarButtonOptions = {
		onPress: ()=> void;
	};
	const renderSynchronizeButton = (
		key: string,
		title: string,
		{ onPress }: SidebarButtonOptions,
	) => {
		const icon = <Animated.View style={{ transform: [{ rotate: syncIconRotation }] }}>
			<SidebarIcon icon='ionicon sync' style={styles_.sidebarIcon} />
		</Animated.View>;

		return (
			<SideMenuItem
				key={key}
				text={title}
				touchableProps={{
					onPress: onPress,
				}}
				depth={0}
				selected={false}
				icon={icon}
				themeId={props.themeId}
				toggleState={ToggleState.Hidden}
			/>
		);
	};

	const makeDivider = (key: string) => {
		return <View role='separator' style={styles_.divider} key={key}></View>;
	};

	const renderBottomPanel = () => {
		const theme = themeStyle(props.themeId);

		const items = [];

		items.push(makeDivider('divider_1'));

		items.push(<BottomPanelActions
			key='bottom-panel-actions'
			dispatch={props.dispatch}
			profileConfig={props.profileConfig}
			themeId={props.themeId}
			iconStyle={styles_.sidebarIcon}
		/>);

		items.push(makeDivider('divider_2'));

		const lines = Synchronizer.reportToLines(props.syncReport);
		const syncReportText = lines.join('\n');

		let decryptionReportText = '';
		if (props.decryptionWorker && props.decryptionWorker.state !== 'idle' && props.decryptionWorker.itemCount) {
			decryptionReportText = _('Decrypting items: %d/%d', props.decryptionWorker.itemIndex + 1, props.decryptionWorker.itemCount);
		}

		let resourceFetcherText = '';
		if (props.resourceFetcher && props.resourceFetcher.toFetchCount) {
			resourceFetcherText = _('Fetching resources: %d/%d', props.resourceFetcher.fetchingCount, props.resourceFetcher.toFetchCount);
		}

		const fullReport = [];
		if (syncReportText) fullReport.push(syncReportText);
		if (resourceFetcherText) fullReport.push(resourceFetcherText);
		if (decryptionReportText) fullReport.push(decryptionReportText);

		items.push(renderSynchronizeButton('synchronize_button', !props.syncStarted ? _('Synchronise') : _('Cancel'), { onPress: synchronize_press }));

		if (fullReport.length) {
			items.push(
				<Text key="sync_report" style={styles_.syncStatus}>
					{fullReport.join('\n')}
				</Text>,
			);
		}

		if (props.syncOnlyOverWifi && props.isOnMobileData) {
			items.push(
				<Text key="net_info" style={styles_.syncStatus}>
					{ _('Mobile data - auto-sync disabled') }
				</Text>,
			);
		}

		return <View style={{ flex: 0, flexDirection: 'column', flexBasis: 'auto', paddingBottom: theme.marginBottom }}>{items}</View>;
	};

	let items = [];

	const theme = themeStyle(props.themeId);

	// HACK: inner height of ScrollView doesn't appear to be calculated correctly when
	// using padding. So instead creating blank elements for padding bottom and top.
	items.push(<View style={{ height: theme.marginSmall }} key="bottom_top_hack" />);

	items.push(
		renderFolderItem(
			{
				title: _('All notes'),
				icon: JSON.stringify({ type: FolderIconType.FontAwesome, name: 'ionicon document-outline' }),
				id: ALL_NOTES_FILTER_ID,
			},
			false,
			0,
		),
	);

	items.push(
		<SideMenuItem
			key='oaklin_map'
			text='Karte'
			touchableProps={{
				onPress: () => {
					props.dispatch({ type: 'SIDE_MENU_CLOSE' });
					void NavService.go('OaklinMap', { folderId: '' });
				},
			}}
			depth={0}
			selected={false}
			icon={<SidebarIcon icon='ionicon map-outline' style={styles_.sidebarIcon} />}
			themeId={props.themeId}
			toggleState={ToggleState.Hidden}
		/>,
	);

	items.push(
		<SideMenuItem
			key='oaklin_calendar'
			text='Kalender'
			touchableProps={{
				onPress: () => {
					props.dispatch({ type: 'SIDE_MENU_CLOSE' });
					void NavService.go('OaklinCalendar');
				},
			}}
			depth={0}
			selected={false}
			icon={<SidebarIcon icon='ionicon calendar-outline' style={styles_.sidebarIcon} />}
			themeId={props.themeId}
			toggleState={ToggleState.Hidden}
		/>,
	);

	if (recentNotesList.length) items.push(
		<SideMenuItem
			key='oaklin_recent'
			text='Zuletzt geöffnet'
			touchableProps={{ onPress: () => setRecentExpanded(expanded => !expanded) }}
			depth={0}
			selected={false}
			icon={<SidebarIcon icon='ionicon time-outline' style={styles_.sidebarIcon} />}
			themeId={props.themeId}
			toggleState={recentExpanded ? ToggleState.Expanded : ToggleState.Collapsed}
			onToggle={() => setRecentExpanded(expanded => !expanded)}
		/>,
	);

	if (recentExpanded && recentNotesList.length) {
		for (const note of recentNotesList) {
			items.push(
				<TouchableOpacity
					key={`oaklin_recent_${note.id}`}
					style={styles_.recentNote}
					accessibilityRole='button'
					onPress={() => {
						activateSequence('other');
						props.dispatch({ type: 'SIDE_MENU_CLOSE' });
						props.dispatch({ type: 'NAV_GO', routeName: 'Note', noteId: note.id });
					}}
				>
					<Text style={styles_.recentNoteText} numberOfLines={1}>{note.title}</Text>
				</TouchableOpacity>,
			);
		}
	}

	items.push(makeDivider('divider_all'));

	const folderTree = useMemo(() => {
		return buildFolderTree(props.folders);
	}, [props.folders]);

	if (props.folders.length) {
		const result = renderFolders({
			folderTree,
			collapsedFolderIds: props.collapsedFolderIds,
		}, renderFolderItem);

		const folderItems = result.items;
		items = items.concat(folderItems);
	}

	const style = {
		flex: 1,
		borderRightWidth: theme.oaklinMaterial3 ? 0 : 1,
		borderRightColor: theme.dividerColor,
		backgroundColor: theme.sideMenuBackgroundColor ?? theme.backgroundColor,
	};

	return (
		<View style={style}>
			<View style={{ flex: 1 }}>
				{theme.sideMenuShowLogo ? <View style={styles_.logo}>
					<View accessibilityLabel='Oaklin'><SvgXml xml={theme.appearance === ThemeAppearance.Dark ? oaklinLogoNightSvg : oaklinLogoSvg} width='100%' height={56}/></View>
					<ProfileChip themeId={props.themeId} profileConfig={props.profileConfig} dispatch={props.dispatch} indent={false}/>
				</View> : <ProfileChip themeId={props.themeId} profileConfig={props.profileConfig} dispatch={props.dispatch} indent={true}/>}
				<ScrollView scrollsToTop={false} style={styles_.menu}>
					{items}
				</ScrollView>
				{renderBottomPanel()}
				{theme.sideMenuShowLandscape ? <SvgXml xml={theme.appearance === ThemeAppearance.Dark ? oaklinHillsNightSvg : oaklinHillsSvg} width='100%' height={72} accessibilityElementsHidden={true} importantForAccessibility='no-hide-descendants'/> : null}
			</View>
			<BottomDrawerMenu
				visible={folderMenuVisible}
				onDismiss={() => setFolderMenuVisible(false)}
				themeId={props.themeId}
				alignment={MenuAlignment.Center}
				title={folderMenuTitle}
				options={folderMenuOptions}
			/>
		</View>
	);
};

export default connect((state: AppState) => {
	return {
		folders: state.folders,
		syncStarted: state.syncStarted,
		syncReport: state.syncReport,
		selectedFolderIds: state.selectedFolderIds,
		selectedSmartFilterId: state.selectedSmartFilterId,
		notesParentType: state.notesParentType,
		locale: state.settings.locale,
		themeId: state.settings.theme,
		collapsedFolderIds: state.collapsedFolderIds,
		decryptionWorker: state.decryptionWorker,
		resourceFetcher: state.resourceFetcher,
		isOnMobileData: state.isOnMobileData,
		syncOnlyOverWifi: state.settings['sync.mobileWifiOnly'],
		profileConfig: state.profileConfig,
		recentNoteEntries: state.settings['oaklin.recentNotes'],
		inboxJopId: state.settings['sync.10.inboxId'],
	};
})(SideMenuContentComponent);
