import * as React from 'react';

import useOnMessage, { HandleMessageCallback, OnMarkForDownloadCallback } from './hooks/useOnMessage';
import { useRef, useCallback, useEffect, useMemo } from 'react';
import { View, ViewStyle } from 'react-native';
import ExtendedWebView from '../ExtendedWebView';
import { WebViewControl } from '../ExtendedWebView/types';
import useOnResourceLongPress from './hooks/useOnResourceLongPress';
import useRerenderHandler, { ResourceInfo } from './hooks/useRerenderHandler';
import useSource from './hooks/useSource';
import { PluginStates } from '@joplin/lib/services/plugins/reducer';
import { MarkupLanguage } from '@joplin/renderer';
import shim from '@joplin/lib/shim';
import { pdfPreview } from '../../utils/oaklin/pdfPreview';
import { ReadingOptions, readingCssInjection } from '../../utils/oaklin/readingMode';
import { NoteNeighbours } from '../../utils/oaklin/noteSequence';
import CommandService from '@joplin/lib/services/CommandService';
import { AppState } from '../../utils/types';
import { connect } from 'react-redux';
import useWebViewSetup from '../../contentScripts/rendererBundle/useWebViewSetup';
import { OnScrollCallback } from '../../contentScripts/rendererBundle/types';
import Logger from '@joplin/utils/Logger';

const perfLogger = Logger.create('NoteBodyViewer-perf');

interface Props {
	themeId: number;
	style: ViewStyle;
	fontSize: number;
	noteBody: string;
	noteMarkupLanguage: MarkupLanguage;
	highlightedKeywords: string[];
	noteResources: Record<string, ResourceInfo>;
	paddingBottom: number;
	initialScrollPercent: number|null;
	noteHash: string;
	onCheckboxChange?: HandleMessageCallback;
	onRequestEditResource?: HandleMessageCallback;
	onMarkForDownload?: OnMarkForDownloadCallback;
	onScroll: OnScrollCallback;
	onLoadEnd?: ()=> void;
	pluginStates: PluginStates;
	showNoteLinkIcon: boolean;
	reading: ReadingOptions;
	neighbours?: NoteNeighbours;
	onNeighbourPress?: (direction: 'previous'|'next')=> void;
}

const onJoplinLinkClick = async (message: string) => {
	try {
		await CommandService.instance().execute('openItem', message);
	} catch (error) {
		await shim.showErrorDialog(error.message);
	}
};

function NoteBodyViewer(props: Props) {
	const webviewRef = useRef<WebViewControl>(null);

	const onScroll = props.onScroll;

	const onResourceLongPress = useOnResourceLongPress(
		{
			onJoplinLinkClick,
			onRequestEditResource: props.onRequestEditResource,
		},
	);

	const onPostMessageJoplin = useOnMessage(props.noteBody, {
		onMarkForDownload: props.onMarkForDownload,
		onJoplinLinkClick,
		onRequestEditResource: props.onRequestEditResource,
		onCheckboxChange: props.onCheckboxChange,
		onResourceLongPress,
	});

	// Oaklin: the viewer asks for pictures of PDF attachments, see afterFullPageRender
	const onNeighbourPress = props.onNeighbourPress;
	const onPostMessage = useCallback((message: string) => {
		if (message === 'oaklinNav:previous' || message === 'oaklinNav:next') {
			onNeighbourPress?.(message === 'oaklinNav:previous' ? 'previous' : 'next');
			return;
		}
		if (!message.startsWith('oaklinPdf:')) {
			onPostMessageJoplin(message);
			return;
		}
		const resourceId = message.slice('oaklinPdf:'.length);
		void pdfPreview(resourceId).then(preview => {
			if (!preview) return;
			webviewRef.current?.injectJS(`window.oaklinShowPdfPreview && window.oaklinShowPdfPreview(${JSON.stringify(resourceId)}, ${JSON.stringify(preview)});`);
		});
	}, [onPostMessageJoplin, onNeighbourPress]);

	const { api: renderer, pageSetup, webViewEventHandlers, hasPluginScripts } = useWebViewSetup({
		webviewRef,
		onBodyScroll: onScroll,
		onPostMessage,
		pluginStates: props.pluginStates,
		themeId: props.themeId,
	});

	useRerenderHandler({
		renderer,
		fontSize: props.fontSize,
		noteBody: props.noteBody,
		noteMarkupLanguage: props.noteMarkupLanguage,
		themeId: props.themeId,
		highlightedKeywords: props.highlightedKeywords,
		noteResources: props.noteResources,
		noteHash: props.noteHash,
		initialScrollPercent: props.initialScrollPercent,

		paddingBottom: props.paddingBottom,
		showNoteLinkIcon: props.showNoteLinkIcon,
	});

	const readingScript = useMemo(() => readingCssInjection(props.reading), [props.reading]);
	const navigationScript = useMemo(() => {
		const data = props.neighbours ? {
			previous: props.neighbours.previous ? { title: props.neighbours.previous.title } : null,
			next: props.neighbours.next ? { title: props.neighbours.next.title } : null,
		} : null;
		return `window.oaklinSetNoteNavigation && window.oaklinSetNoteNavigation(${JSON.stringify(data)});`;
	}, [props.neighbours]);
	const injectReading = useCallback(() => {
		webviewRef.current?.injectJS(readingScript + navigationScript);
	}, [readingScript, navigationScript]);
	useEffect(() => {
		injectReading();
	}, [injectReading]);

	const loadStartRef = useRef(Date.now());
	const onLoadStart = useCallback(() => {
		loadStartRef.current = Date.now();
	}, []);
	const onLoadEnd = useCallback(() => {
		perfLogger.info(`[perf] WebView onLoadEnd fired ${Date.now() - loadStartRef.current} ms after load start`);
		webViewEventHandlers.onLoadEnd();
		injectReading();
		if (props.onLoadEnd) props.onLoadEnd();
	}, [props.onLoadEnd, webViewEventHandlers, injectReading]);

	const { html, js } = useSource(pageSetup, props.themeId);

	return (
		<View style={props.style}>
			<ExtendedWebView
				ref={webviewRef}
				webviewInstanceId='NoteBodyViewer'
				testID='NoteBodyViewer'
				html={html}
				allowFileAccessFromJs={true}
				injectedJavaScript={js}
				mixedContentMode="always"
				onLoadStart={onLoadStart}
				onLoadEnd={onLoadEnd}
				onMessage={webViewEventHandlers.onMessage}
				hasPluginScripts={hasPluginScripts}
			/>
		</View>
	);
}

export default connect((state: AppState) => ({
	themeId: state.settings.theme,
	fontSize: state.settings['style.viewer.fontSize'],
	pluginStates: state.pluginService.plugins,
	showNoteLinkIcon: state.settings['notes.showNoteLinkIcon'],
	reading: state.settings['oaklin.reading'],
}))(NoteBodyViewer);
