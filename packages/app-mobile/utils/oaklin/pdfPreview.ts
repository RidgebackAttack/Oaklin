import { NativeModules, Platform } from 'react-native';
import Resource from '@joplin/lib/models/Resource';
import Setting from '@joplin/lib/models/Setting';
import shim from '@joplin/lib/shim';
import Logger from '@joplin/utils/Logger';

const logger = Logger.create('oaklin/pdfPreview');

const previewWidth = 900;

export interface PdfPreview {
	dataUrl: string;
	pages: number;
	fileUrl: string;
	shown: boolean;
}

// First page of a PDF attachment as an image for the note viewer, or null if it cannot be shown
export const pdfPreview = async (resourceId: string): Promise<PdfPreview|null> => {
	const renderer = NativeModules.OaklinPdfThumbnail;
	if (Platform.OS !== 'android' || !renderer) return null;

	const resource = await Resource.load(resourceId);
	if (!resource || resource.mime !== 'application/pdf' || !await Resource.isReady(resource)) return null;

	try {
		const source = Resource.fullPath(resource);
		const output = `${Setting.value('cacheDir')}/oaklin-pdf-previews/${resource.id}-${resource.updated_time}.jpg`;
		const path: string = await renderer.renderFirstPage(source, output, previewWidth);
		const pages: number = await renderer.pageCount(source);
		const base64 = await shim.fsDriver().readFile(path, 'base64');
		return { dataUrl: `data:image/jpeg;base64,${base64}`, pages, fileUrl: `file://${source}`, shown: Setting.value('oaklin.pdfPreviewShown') };
	} catch (error) {
		logger.info(`No preview for ${resourceId}`, error);
		return null;
	}
};
