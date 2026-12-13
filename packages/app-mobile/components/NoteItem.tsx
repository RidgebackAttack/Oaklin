import * as React from 'react';
import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { connect } from 'react-redux';
import { Text, StyleSheet, TextStyle, View, ViewStyle, AccessibilityInfo, DimensionValue, Image } from 'react-native';
import Checkbox from './Checkbox';
import Note from '@joplin/lib/models/Note';
import time from '@joplin/lib/time';
import { themeStyle } from './global-style';
import { _ } from '@joplin/lib/locale';
import { AppState } from '../utils/types';
import { Dispatch } from 'redux';
import { NoteEntity } from '@joplin/lib/services/database/types';
import useOnLongPressProps from '../utils/hooks/useOnLongPressProps';
import MultiTouchableOpacity from './buttons/MultiTouchableOpacity';
import { escapeRegExp } from '@joplin/lib/string-utils';
import isNoteLockEnabled from '@joplin/lib/services/noteLock/isNoteLockEnabled';
import NoteLockNote from '@joplin/lib/services/noteLock/NoteLockNote';
import NoteLockSession from '@joplin/lib/services/noteLock/NoteLockSession';
import { DialogContext } from './DialogManager';
import Icon from './Icon';
import isSyncDisabledConflict from '@joplin/lib/services/noteList/isSyncDisabledConflict';
import { noteIsLockedInShare } from '@joplin/lib/models/utils/readOnly';
import { SvgXml } from 'react-native-svg';
import plainTextExcerpt from '../utils/oaklin/plainTextExcerpt';
import noteAttachments, { NoteAttachments } from '../utils/oaklin/noteAttachments';
import SwipeableRow, { SwipeAction } from './oaklin/SwipeableRow';
import { setNotePinned } from '../utils/oaklin/pinnedNotes';
import { openMoveNote } from '../utils/oaklin/moveNote';
import { activateSequence, SequenceSource } from '../utils/oaklin/noteSequence';

interface Props {
	dispatch: Dispatch;
	themeId: number;
	note: NoteEntity;
	noteSelectionEnabled: boolean;
	selectedNoteIds: string[];
	highlightedWord?: string;
	index?: number;
	pinned?: boolean;
	tileColumns?: number;
	folderTitle?: string;
	stripeColor?: string;
	swipeActions: boolean;
	sequenceSource?: SequenceSource;
}

const pinnedAcornSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 32"><path d="M3 12 C3 6 23 6 23 12 L23 13 L3 13 Z" fill="#6B4423"/><path d="M13 3 L13 7" stroke="#6B4423" stroke-width="2.5" stroke-linecap="round"/><path d="M5 13 L21 13 C21 22 17 29 13 30 C9 29 5 22 5 13 Z" fill="#A86A35"/></svg>';

const useStyles = (themeId: number, showTopBorder: boolean) => {
	return useMemo(() => {
		const theme = themeStyle(themeId);

		const material3 = !!theme.oaklinMaterial3;

		const listItemDivider: ViewStyle = {
			borderTopWidth: showTopBorder && !material3 ? 1 : 0,
			borderTopColor: theme.dividerColor,
			marginLeft: theme.marginLeft,
			marginRight: theme.marginRight,
		};

		const selectionWrapper: ViewStyle = {
			flexDirection: 'row',
			// backgroundColor: theme.backgroundColor,
			...(material3 ? {
				marginHorizontal: theme.marginMedium,
				marginVertical: 4,
				borderRadius: 16,
				borderWidth: 1,
				borderColor: theme.dividerColor,
				backgroundColor: theme.backgroundColor,
				overflow: 'hidden' as const,
			} : {}),
		};

		const listItemPressable: ViewStyle = {
			flexGrow: 1,
			flexShrink: 1,
			alignSelf: 'stretch',
			paddingTop: material3 ? theme.marginMedium : theme.marginTop,
			paddingBottom: material3 ? theme.marginMedium : theme.marginBottom,
		};
		const listItemPressableWithCheckbox: ViewStyle = {
			...listItemPressable,
			paddingRight: theme.marginRight,
		};
		const listItemPressableWithoutCheckbox: ViewStyle = {
			...listItemPressable,
			paddingLeft: theme.marginLeft,
			paddingRight: theme.marginRight,
		};

		const listItemText: TextStyle = {
			flexShrink: 1,
			color: theme.color,
			fontSize: theme.fontSize,
			fontFamily: theme.appFontFamily,
			fontWeight: material3 ? 'bold' : undefined,
		};

		const listItemTextWithCheckbox = { ...listItemText };

		const tileWrapper: ViewStyle = {
			flexDirection: 'row',
			aspectRatio: 1,
			marginHorizontal: theme.marginMedium / 2,
			marginVertical: theme.marginMedium / 2,
			borderRadius: 16,
			borderWidth: 1,
			borderColor: theme.dividerColor,
			backgroundColor: theme.backgroundColor,
			overflow: 'hidden',
		};

		const selectionWrapperSelected = { ...selectionWrapper };
		selectionWrapperSelected.backgroundColor = theme.selectedColor;
		selectionWrapperSelected.borderColor = theme.selectedColor;
		if (material3) {
			selectionWrapperSelected.borderColor = theme.selectionAccentColor ?? theme.selectedColor;
		} else {
			selectionWrapperSelected.borderTopWidth = 1;
			selectionWrapperSelected.borderBottomWidth = 1;
			selectionWrapperSelected.marginVertical = -1;
		}

		return StyleSheet.create({
			tileWrapper,
			tileWrapperSelected: {
				...tileWrapper,
				backgroundColor: theme.selectedColor,
				borderColor: theme.selectionAccentColor ?? theme.selectedColor,
			},
			tileContent: {
				flex: 1,
			},
			tileFooter: {
				marginTop: 'auto',
			},
			cardRow: {
				flexDirection: 'row',
				alignItems: 'center',
			},
			listThumbnail: {
				width: 52,
				height: 52,
				borderRadius: 10,
				marginLeft: theme.marginMedium,
				backgroundColor: theme.oddBackgroundColor,
			},
			tileThumbnail: {
				width: '100%',
				height: 72,
				borderRadius: 10,
				marginBottom: 6,
				backgroundColor: theme.oddBackgroundColor,
			},
			documentBadge: {
				width: 52,
				height: 52,
				borderRadius: 10,
				marginLeft: theme.marginMedium,
				backgroundColor: theme.oddBackgroundColor,
				borderWidth: 1,
				borderColor: theme.dividerColor,
				alignItems: 'center',
				justifyContent: 'center',
			},
			documentBadgeIcon: {
				color: theme.color4,
				fontSize: 20,
			},
			documentBadgeText: {
				color: theme.color4,
				fontSize: 10,
				fontWeight: 'bold',
			},
			footerRow: {
				flexDirection: 'row',
				alignItems: 'center',
				marginTop: 2,
			},
			attachmentIcon: {
				color: theme.colorFaded,
				fontSize: theme.fontSizeSmaller,
				marginRight: 2,
			},
			footerText: {
				color: theme.colorFaded,
				fontSize: theme.fontSizeSmaller,
				fontFamily: theme.appFontFamily,
				flexShrink: 1,
			},
			listItemDivider,
			listItemText,
			titleRow: {
				flexDirection: 'row',
				alignItems: 'center',
			},
			lockIcon: {
				color: theme.color,
				fontSize: theme.fontSize,
				marginRight: 8,
			},
			syncDisabledIcon: {
				color: theme.colorFaded,
				fontSize: theme.fontSize,
				marginRight: 8,
			},
			selectionWrapper,
			listItemPressableWithoutCheckbox,
			listItemPressableWithCheckbox,
			listItemTextWithCheckbox,
			highlightedText: {
				backgroundColor: theme.searchMarkerBackgroundColor,
				color: theme.searchMarkerColor,
			},
			selectionWrapperSelected,
			checkboxStyle: {
				color: theme.color,
				paddingLeft: theme.marginLeft,
				paddingRight: 10,
			},
			checkedOpacityStyle: {
				opacity: 0.4,
			},
			uncheckedOpacityStyle: { },
			cardContent: {
				flexShrink: 1,
				flexGrow: 1,
			},
			excerptText: {
				color: theme.colorFaded,
				fontSize: theme.fontSizeSmaller,
				fontFamily: theme.appFontFamily,
				marginTop: 2,
			},
			pinnedIcon: {
				marginLeft: 6,
			},
			dateText: {
				color: theme.colorFaded,
				fontSize: theme.fontSizeSmaller,
				fontFamily: theme.appFontFamily,
				marginTop: 2,
			},
		});
	}, [themeId, showTopBorder]);
};

const NoteItemComponent: React.FC<Props> = memo(props => {
	const styles = useStyles(props.themeId, props.index !== 0);
	const dialogs = useContext(DialogContext);
	const [checkboxKey, setCheckboxKey] = useState(0);
	const suppressPressUntilRef = useRef(0);

	const todoCheckbox_change = useCallback(async (checked: boolean) => {
		if (!props.note) return;

		// Ignore the row press emitted by the checkbox gesture without blocking a deliberate
		// follow-up tap on the row.
		if (isNoteLockEnabled() || noteIsLockedInShare(props.note)) suppressPressUntilRef.current = Date.now() + 100;

		// Duplicates the locked-note guard in app-desktop/gui/NoteListItem/NoteListItem.tsx.
		const lockState = await Note.load(props.note.id, { fields: ['is_locked', 'share_id'] });
		if (noteIsLockedInShare(lockState)) {
			setCheckboxKey(key => key + 1);
			await dialogs.error(_('This note is read-only because it is locked and contained within a share. To enable editing, it must be moved outside of the share.'));
			return;
		}
		if (isNoteLockEnabled()) {
			if (NoteLockNote.isLocked(lockState) && !NoteLockSession.instance().isUnlocked()) {
				// The checkbox keeps its own checked state, so a remount reverts the tick.
				setCheckboxKey(key => key + 1);
				await dialogs.error(_('Cannot change a locked note while the session is locked'));
				return;
			}
		}

		const newNote = {
			id: props.note.id,
			todo_completed: checked ? time.unixMs() : 0,
		};
		await Note.save(newNote);

		props.dispatch({ type: 'NOTE_SORT' });
	}, [props.note, props.dispatch, dialogs]);

	const onPress = useCallback(() => {
		// Suppress touch release triggers during interval, to avoid conflicting with right click event handling on web
		if (Date.now() < suppressPressUntilRef.current) return;
		if (!props.note) return;
		if (props.note.encryption_applied) return;

		if (props.noteSelectionEnabled) {
			props.dispatch({
				type: 'NOTE_SELECTION_TOGGLE',
				id: props.note.id,
			});
		} else {
			activateSequence(props.sequenceSource ?? 'other');
			props.dispatch({
				type: 'NAV_GO',
				routeName: 'Note',
				noteId: props.note.id,
			});
		}
	}, [props.note, props.noteSelectionEnabled, props.dispatch, props.sequenceSource]);

	const onLongPress = useCallback(() => {
		const now = Date.now();
		// Suppress duplicate long press triggers during interval, to avoid conflicting with right click event handling on web
		if (now < suppressPressUntilRef.current) return;
		suppressPressUntilRef.current = now + 500;

		if (!props.note) return;

		if (!props.noteSelectionEnabled) {
			AccessibilityInfo.announceForAccessibility(_('Entering selection mode'));
		}

		props.dispatch({
			type: props.noteSelectionEnabled ? 'NOTE_SELECTION_TOGGLE' : 'NOTE_SELECTION_START',
			id: props.note.id,
		});
	}, [props.dispatch, props.note, props.noteSelectionEnabled]);


	const note = props.note ?? {};
	const isTodo = !!Number(note.is_todo);
	const checkboxChecked = !!Number(note.todo_completed);

	const checkboxStyle = styles.checkboxStyle;
	const listItemTextStyle = isTodo ? styles.listItemTextWithCheckbox : styles.listItemText;
	const opacityStyle = isTodo && checkboxChecked ? styles.checkedOpacityStyle : styles.uncheckedOpacityStyle;
	const isSelected = props.noteSelectionEnabled && props.selectedNoteIds.includes(note.id);
	const showSyncDisabledIcon = isSyncDisabledConflict(note);
	const showLockIcon = isNoteLockEnabled() && !!note.is_locked;

	const showExcerpt = !showLockIcon && !Number(note.encryption_applied);
	const [excerpt, setExcerpt] = useState('');
	const [attachments, setAttachments] = useState<NoteAttachments|null>(null);
	useEffect(() => {
		if (!showExcerpt || !note.id) {
			setExcerpt('');
			setAttachments(null);
			return () => {};
		}
		let cancelled = false;
		void (async () => {
			const body = await Note.bodyExcerpt(note.id);
			if (!cancelled) setExcerpt(plainTextExcerpt(body));
			const files = await noteAttachments(note.id, note.updated_time);
			if (!cancelled) setAttachments(files.count ? files : null);
		})();
		return () => {
			cancelled = true;
		};
	}, [note.id, note.updated_time, showExcerpt]);

	const tile = !!props.tileColumns;
	const baseWrapperStyle = tile ? (isSelected ? styles.tileWrapperSelected : styles.tileWrapper) : (isSelected ? styles.selectionWrapperSelected : styles.selectionWrapper);
	const selectionWrapperStyle = props.stripeColor ? [baseWrapperStyle, { borderLeftWidth: 6, borderLeftColor: props.stripeColor }] : baseWrapperStyle;

	const noteTitle = Note.displayTitle(note);
	const highlightedWord = props.highlightedWord;
	const displayedNoteTitle = highlightedWord ? noteTitle.split(new RegExp(`(${escapeRegExp(highlightedWord)})`, 'i')).map((part, index) => {
		return part.toLowerCase() === highlightedWord.toLowerCase() ? <Text key={index} style={styles.highlightedText}>{part}</Text> : part;
	}) : noteTitle;
	const selectDeselectLabel = isSelected ? _('Deselect') : _('Select');
	const onLongPressProps = useOnLongPressProps({ onLongPress, actionDescription: selectDeselectLabel });

	const todoCheckbox = isTodo ? <Checkbox
		key={checkboxKey}
		style={checkboxStyle}
		checked={checkboxChecked}
		onChange={todoCheckbox_change}
		accessibilityLabel={_('to-do: %s', noteTitle)}
	/> : null;

	const titleElement = <Text style={listItemTextStyle} numberOfLines={tile ? 3 : undefined}>{displayedNoteTitle}</Text>;
	const showDate = !!note.user_updated_time;
	const footerText = [props.folderTitle, showDate ? time.formatMsToLocal(note.user_updated_time) : ''].filter(t => !!t).join(' · ');

	const tileImage = tile && attachments?.imagePath ? <Image source={{ uri: attachments.imagePath }} style={styles.tileThumbnail} resizeMode='cover' /> : null;
	const listPreview = tile || !attachments ? null : attachments.imagePath ? (
		<Image source={{ uri: attachments.imagePath }} style={styles.listThumbnail} resizeMode='cover' />
	) : attachments.documentLabel ? (
		<View style={styles.documentBadge}>
			<Icon name='ionicon document-text-outline' style={styles.documentBadgeIcon} accessibilityLabel={null} />
			<Text style={styles.documentBadgeText}>{attachments.documentLabel}</Text>
		</View>
	) : null;

	const pressableProps = {
		style: isTodo ? styles.listItemPressableWithCheckbox : styles.listItemPressableWithoutCheckbox,
		accessibilityHint: props.noteSelectionEnabled ? '' : _('Opens note'),
		'aria-pressed': props.noteSelectionEnabled ? isSelected : undefined,
		accessibilityState: { selected: isSelected },
		...onLongPressProps,
	};
	const rightSwipe: SwipeAction|null = !note.id || note.encryption_applied ? null : isTodo ? {
		label: checkboxChecked ? '↺ Wieder offen' : '✓ Erledigt',
		color: '#2f5d43',
		onAction: () => { void todoCheckbox_change(!checkboxChecked); },
	} : {
		label: props.pinned ? '📌 Lösen' : '📌 Anheften',
		color: '#2f5d43',
		onAction: () => { void setNotePinned(note.id, !props.pinned); },
	};
	const leftSwipe: SwipeAction|null = !note.id || note.encryption_applied ? null : {
		label: 'Verschieben 📁',
		color: '#a86a35',
		onAction: () => openMoveNote({ noteId: note.id, title: noteTitle, currentFolderId: note.parent_id }),
	};
	const swipeEnabled = !!props.swipeActions && !tile && !props.noteSelectionEnabled;

	return (
		<View style={[opacityStyle, tile ? { width: `${100 / props.tileColumns}%` as DimensionValue } : null]}>
			{!tile && <View style={styles.listItemDivider}/>}
			<SwipeableRow enabled={swipeEnabled} rightSwipe={rightSwipe} leftSwipe={leftSwipe}>
			<MultiTouchableOpacity
				{...pressableProps}
				containerProps={{
					style: selectionWrapperStyle,
				}}
				onPress={onPress}
				beforePressable={todoCheckbox}
			>
				<View style={tile ? styles.tileContent : styles.cardRow}>
					<View style={tile ? styles.tileContent : styles.cardContent}>
						{tileImage}
						{showSyncDisabledIcon || showLockIcon || props.pinned ? (
							<View style={styles.titleRow}>
								{showSyncDisabledIcon && <Icon name='ionicon cloud-offline-outline' style={styles.syncDisabledIcon} accessibilityLabel={_('Local only')} />}
								{showLockIcon && <Icon name='fas fa-lock' style={styles.lockIcon} accessibilityLabel={_('Locked')} />}
								{titleElement}
								{props.pinned && <SvgXml xml={pinnedAcornSvg} width={12} height={15} style={styles.pinnedIcon} accessibilityLabel={_('Pinned')}/>}
							</View>
						) : titleElement}
						{!!excerpt && <Text style={styles.excerptText} numberOfLines={tile ? (tileImage ? 2 : 5) : 2}>{excerpt}</Text>}
						{(!!footerText || !!attachments) && <View style={[styles.footerRow, tile ? styles.tileFooter : null]}>
							{!!attachments && <Icon name='ionicon attach' style={styles.attachmentIcon} accessibilityLabel={_('Attachments')} />}
							<Text style={styles.footerText} numberOfLines={1}>{[attachments && attachments.count > 1 ? `${attachments.count}` : '', footerText].filter(t => !!t).join(' · ')}</Text>
						</View>}
					</View>
					{listPreview}
				</View>
			</MultiTouchableOpacity>
			</SwipeableRow>
		</View>
	);
});

export default connect((state: AppState) => {
	return {
		themeId: state.settings.theme,
		noteSelectionEnabled: state.noteSelectionEnabled,
		selectedNoteIds: state.selectedNoteIds,
		swipeActions: state.settings['oaklin.swipeActions'],
	};
})(NoteItemComponent);
