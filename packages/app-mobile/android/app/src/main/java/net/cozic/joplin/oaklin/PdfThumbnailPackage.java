package net.cozic.joplin.oaklin;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;

import androidx.annotation.NonNull;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.uimanager.ViewManager;

import java.io.File;
import java.io.FileOutputStream;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Oaklin: renders the first page of a PDF to a small JPEG for the note list
public class PdfThumbnailPackage implements ReactPackage {

	@NonNull
	@Override
	public List<NativeModule> createNativeModules(@NonNull ReactApplicationContext reactContext) {
		return Collections.singletonList(new PdfThumbnailModule(reactContext));
	}

	@NonNull
	@Override
	public List<ViewManager> createViewManagers(@NonNull ReactApplicationContext reactContext) {
		return Collections.emptyList();
	}

	public static class PdfThumbnailModule extends ReactContextBaseJavaModule {
		// One page at a time keeps memory use low while scrolling through many notes
		private static final ExecutorService executor = Executors.newSingleThreadExecutor();

		public PdfThumbnailModule(@NonNull ReactApplicationContext context) {
			super(context);
		}

		@NonNull
		@Override
		public String getName() {
			return "OaklinPdfThumbnail";
		}

		@ReactMethod
		public void pageCount(String pdfPath, Promise promise) {
			executor.execute(() -> {
				try (ParcelFileDescriptor descriptor = ParcelFileDescriptor.open(new File(pdfPath), ParcelFileDescriptor.MODE_READ_ONLY);
					PdfRenderer renderer = new PdfRenderer(descriptor)) {
					promise.resolve(renderer.getPageCount());
				} catch (Throwable error) {
					promise.reject("OAKLIN_PDF_PAGE_COUNT", error.getMessage() != null ? error.getMessage() : error.toString());
				}
			});
		}

		@ReactMethod
		public void renderFirstPage(String pdfPath, String outputPath, double width, Promise promise) {
			executor.execute(() -> {
				File output = new File(outputPath);
				if (output.exists() && output.length() > 0) {
					promise.resolve(outputPath);
					return;
				}

				ParcelFileDescriptor descriptor = null;
				PdfRenderer renderer = null;
				try {
					descriptor = ParcelFileDescriptor.open(new File(pdfPath), ParcelFileDescriptor.MODE_READ_ONLY);
					renderer = new PdfRenderer(descriptor);
					if (renderer.getPageCount() == 0) throw new Exception("PDF has no pages");

					PdfRenderer.Page page = renderer.openPage(0);
					int targetWidth = Math.max(32, (int) width);
					int targetHeight = Math.max(32, Math.min(targetWidth * 3, targetWidth * page.getHeight() / Math.max(1, page.getWidth())));
					Bitmap bitmap = Bitmap.createBitmap(targetWidth, targetHeight, Bitmap.Config.ARGB_8888);
					bitmap.eraseColor(Color.WHITE);
					page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
					page.close();

					File parent = output.getParentFile();
					if (parent != null && !parent.exists()) parent.mkdirs();
					try (FileOutputStream stream = new FileOutputStream(output)) {
						bitmap.compress(Bitmap.CompressFormat.JPEG, 80, stream);
					}
					bitmap.recycle();
					promise.resolve(outputPath);
				} catch (Throwable error) {
					promise.reject("OAKLIN_PDF_THUMBNAIL", error.getMessage() != null ? error.getMessage() : error.toString());
				} finally {
					try {
						if (renderer != null) renderer.close();
						if (descriptor != null) descriptor.close();
					} catch (Exception ignored) {
					}
				}
			});
		}
	}
}
