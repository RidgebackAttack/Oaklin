package net.cozic.joplin.oaklin;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.util.Base64;

import androidx.annotation.NonNull;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.uimanager.ViewManager;

import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Oaklin: the characteristic colour of a notebook icon (emoji or image), used to colour its notes
public class ColorsPackage implements ReactPackage {

	@NonNull
	@Override
	public List<NativeModule> createNativeModules(@NonNull ReactApplicationContext reactContext) {
		return Collections.singletonList(new ColorsModule(reactContext));
	}

	@NonNull
	@Override
	public List<ViewManager> createViewManagers(@NonNull ReactApplicationContext reactContext) {
		return Collections.emptyList();
	}

	public static class ColorsModule extends ReactContextBaseJavaModule {
		private final ExecutorService executor = Executors.newSingleThreadExecutor();

		public ColorsModule(@NonNull ReactApplicationContext context) {
			super(context);
		}

		@NonNull
		@Override
		public String getName() {
			return "OaklinColors";
		}

		private static Bitmap emojiBitmap(String emoji) {
			Bitmap bitmap = Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888);
			Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
			paint.setTextSize(48);
			paint.setTextAlign(Paint.Align.CENTER);
			new Canvas(bitmap).drawText(emoji, 32, 50, paint);
			return bitmap;
		}

		private static Bitmap imageBitmap(String dataUrl) {
			int comma = dataUrl.indexOf(',');
			byte[] bytes = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT);
			Bitmap full = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
			if (full == null) return null;
			return Bitmap.createScaledBitmap(full, 64, 64, true);
		}

		// Average of the visible pixels, weighted towards saturated ones so that outlines and white areas count less
		private static String characteristicColor(Bitmap bitmap) {
			double red = 0, green = 0, blue = 0, total = 0;
			float[] hsv = new float[3];
			for (int y = 0; y < bitmap.getHeight(); y++) {
				for (int x = 0; x < bitmap.getWidth(); x++) {
					int pixel = bitmap.getPixel(x, y);
					if (Color.alpha(pixel) < 128) continue;
					Color.colorToHSV(pixel, hsv);
					double weight = 0.05 + hsv[1] * hsv[2];
					red += Color.red(pixel) * weight;
					green += Color.green(pixel) * weight;
					blue += Color.blue(pixel) * weight;
					total += weight;
				}
			}
			if (total == 0) return null;
			return String.format("#%02x%02x%02x", (int) (red / total), (int) (green / total), (int) (blue / total));
		}

		@ReactMethod
		public void iconColor(String icon, boolean isImage, Promise promise) {
			executor.execute(() -> {
				try {
					Bitmap bitmap = isImage ? imageBitmap(icon) : emojiBitmap(icon);
					promise.resolve(bitmap == null ? null : characteristicColor(bitmap));
				} catch (Exception error) {
					promise.resolve(null);
				}
			});
		}
	}
}
