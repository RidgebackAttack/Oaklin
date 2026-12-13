import * as React from 'react';

import { Component } from 'react';

import { connect } from 'react-redux';
import { Dispatch } from 'redux';
import { FlatList, Text, StyleSheet, Button, View, LayoutChangeEvent } from 'react-native';
import { FolderEntity, NoteEntity } from '@joplin/lib/services/database/types';
import { AppState } from '../utils/types';
import getEmptyFolderMessage from '@joplin/lib/components/shared/NoteList/getEmptyFolderMessage';
import Folder from '@joplin/lib/models/Folder';

import { _ } from '@joplin/lib/locale';
import NoteItem from './NoteItem';
import { themeStyle } from './global-style';
import { onPinnedNotesChanged, pinnedNoteIds } from '../utils/oaklin/pinnedNotes';
import { ALL_NOTES_FILTER_ID } from '@joplin/lib/reserved-ids';
import { getTrashFolderId } from '@joplin/lib/services/trash';
import { useFolderColors } from '../utils/oaklin/folderColors';
import NotebookBanner from './oaklin/NotebookBanner';
import EmptyState from './oaklin/EmptyState';
import { registerListSequence } from '../utils/oaklin/noteSequence';

interface NoteListProps {
	themeId: number;
	dispatch: Dispatch;
	notesSource: string;
	items: NoteEntity[];
	folders: FolderEntity[];
	noteSelectionEnabled?: boolean;
	selectedFolderId: string|null;
	notesParentType: string;
	selectedSmartFilterId: string|null;
	layout: string;
	bannerEnabled: boolean;
	folderColors: Record<string, string>;
}

class NoteListComponent extends Component<NoteListProps> {
	private rootRef_: FlatList;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- StyleSheet.NamedStyles<T> requires T to be the style record being passed; `any` matches the existing pattern in other mobile components
	private styles_: Record<string, StyleSheet.NamedStyles<any>>;
	private pinnedIds_ = new Set<string>();
	private removePinnedListener_: (()=> void)|null = null;
	private listWidth_ = 0;

	public constructor(props: NoteListProps) {
		super(props);

		this.state = {
			items: [],
			selectedItemIds: [],
		};
		this.rootRef_ = null;
		this.styles_ = {};

		this.createNotebookButton_click = this.createNotebookButton_click.bind(this);
	}

	private styles() {
		const themeId = this.props.themeId;
		const theme = themeStyle(themeId);

		if (this.styles_[themeId]) return this.styles_[themeId];
		this.styles_ = {};

		const styles = {
			noItemMessage: {
				paddingLeft: theme.marginLeft,
				paddingRight: theme.marginRight,
				paddingTop: theme.marginTop,
				paddingBottom: theme.marginBottom,
				fontSize: theme.fontSize,
				color: theme.color,
				textAlign: 'center',
			},
			noNotebookView: {

			},
		};

		this.styles_[themeId] = StyleSheet.create(styles);
		return this.styles_[themeId];
	}

	private createNotebookButton_click() {
		this.props.dispatch({
			type: 'NAV_GO',
			routeName: 'Folder',
			folderId: null,
		});
	}

	private refreshPinned_ = async () => {
		const ids = await pinnedNoteIds();
		const changed = ids.size !== this.pinnedIds_.size || [...ids].some(id => !this.pinnedIds_.has(id));
		this.pinnedIds_ = ids;
		if (changed) this.forceUpdate();
	};

	public componentDidMount() {
		this.removePinnedListener_ = onPinnedNotesChanged(() => void this.refreshPinned_());
		void this.refreshPinned_();
	}

	public componentDidUpdate(prevProps: NoteListProps) {
		if (prevProps.items !== this.props.items) void this.refreshPinned_();
	}

	public componentWillUnmount() {
		this.removePinnedListener_?.();
	}

	private sortedItems_() {
		if (!this.pinnedIds_.size) return this.props.items;
		const pinned = this.props.items.filter(note => this.pinnedIds_.has(note.id));
		if (!pinned.length) return this.props.items;
		return pinned.concat(this.props.items.filter(note => !this.pinnedIds_.has(note.id)));
	}

	private onListLayout_ = (event: LayoutChangeEvent) => {
		const width = event.nativeEvent.layout.width;
		if (Math.abs(width - this.listWidth_) < 1) return;
		this.listWidth_ = width;
		if (this.props.layout === 'tiles') this.forceUpdate();
	};

	private folderTitles_() {
		if (this.props.notesParentType !== 'SmartFilter' || this.props.selectedSmartFilterId !== ALL_NOTES_FILTER_ID) return null;
		const titles = new Map<string, string>();
		for (const folder of this.props.folders) titles.set(folder.id, folder.title);
		return titles;
	}

	public UNSAFE_componentWillReceiveProps(newProps: NoteListProps) {
		// Make sure scroll position is reset when switching from one folder to another or to a tag list.
		if (this.rootRef_ && newProps.notesSource !== this.props.notesSource) {
			this.rootRef_.scrollToOffset({ offset: 0, animated: false });
		}
	}

	private banner_() {
		if (!this.props.bannerEnabled || this.props.notesParentType !== 'Folder' || !this.props.selectedFolderId) return null;
		const folder = this.props.folders.find(f => f.id === this.props.selectedFolderId);
		if (!folder) return null;
		return <NotebookBanner themeId={this.props.themeId} folder={folder} folders={this.props.folders} noteCount={this.props.items.length}/>;
	}

	public render() {
		// `enableEmptySections` is to fix this warning: https://github.com/FaridSafi/react-native-gifted-listview/issues/39

		if (this.props.items.length) {
			const theme = themeStyle(this.props.themeId);
			const tiles = this.props.layout === 'tiles';
			const columns = tiles ? Math.max(2, Math.floor((this.listWidth_ || 360) / 170)) : 1;
			const folderTitles = this.folderTitles_();
			const items = this.sortedItems_();
			registerListSequence(this.props.items.map(note => note.id));
			return <FlatList
				ref={ref => { this.rootRef_ = ref; }}
				key={`columns-${columns}`}
				numColumns={columns}
				onLayout={this.onListLayout_}
				data={items}
				renderItem={({ item, index }) => <NoteItem
					note={item}
					index={index}
					pinned={this.pinnedIds_.has(item.id)}
					tileColumns={tiles ? columns : undefined}
					folderTitle={folderTitles?.get(item.parent_id)}
					stripeColor={this.props.folderColors[item.parent_id]}
					sequenceSource='notes'
				/>}
				ListHeaderComponent={this.banner_()}
				extraData={this.pinnedIds_}
				keyExtractor={item => item.id}
				style={theme.oaklinMaterial3 || tiles ? { backgroundColor: theme.oddBackgroundColor } : undefined}
				contentContainerStyle={theme.oaklinMaterial3 || tiles ? { paddingTop: 4, paddingBottom: 96, paddingHorizontal: tiles ? theme.marginMedium / 2 : 0 } : undefined}
			/>;
		} else {
			if (!Folder.atLeastOneRealFolderExists(this.props.folders)) {
				const noItemMessage = _('You currently have no notebooks.');
				return (
					<View style={this.styles().noNotebookView}>
						<Text style={this.styles().noItemMessage}>{noItemMessage}</Text>
						<Button title={_('Create a notebook')} onPress={this.createNotebookButton_click} />
					</View>
				);
			} else {
				const inNotebook = this.props.notesParentType === 'Folder' && this.props.selectedFolderId !== getTrashFolderId();
				const message = inNotebook
					? 'Dieses Notizbuch ist leer. Tippe auf +, um die erste Notiz zu pflanzen – oder nimm eine Vorlage.'
					: getEmptyFolderMessage(this.props.folders, this.props.selectedFolderId);
				return <View>
					{this.banner_()}
					<EmptyState themeId={this.props.themeId} title='Hier wächst noch nichts' message={message}/>
				</View>;
			}
		}
	}
}


const NoteListWithColors = (props: Omit<NoteListProps, 'folderColors'>) => {
	const folderColors = useFolderColors(props.folders);
	return <NoteListComponent {...props} folderColors={folderColors}/>;
};

const NoteList = connect((state: AppState) => {
	return {
		items: state.notes,
		folders: state.folders,
		notesSource: state.notesSource,
		themeId: state.settings.theme,
		noteSelectionEnabled: state.noteSelectionEnabled,
		selectedFolderId: state.selectedFolderId,
		notesParentType: state.notesParentType,
		selectedSmartFilterId: state.selectedSmartFilterId,
		layout: state.settings['oaklin.noteListLayout'],
		bannerEnabled: state.settings['oaklin.notebookBanner'],
	};
})(NoteListWithColors);

export default NoteList;
