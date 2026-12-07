package net.cozic.joplin.oaklin;

import android.app.Activity;
import android.view.WindowManager;

import androidx.annotation.NonNull;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.uimanager.ViewManager;

import java.util.Collections;
import java.util.List;

// Oaklin: keeps the screen on, e.g. while following a tour on the map
public class ScreenPackage implements ReactPackage {

	@NonNull
	@Override
	public List<NativeModule> createNativeModules(@NonNull ReactApplicationContext reactContext) {
		return Collections.singletonList(new ScreenModule(reactContext));
	}

	@NonNull
	@Override
	public List<ViewManager> createViewManagers(@NonNull ReactApplicationContext reactContext) {
		return Collections.emptyList();
	}

	public static class ScreenModule extends ReactContextBaseJavaModule {
		public ScreenModule(@NonNull ReactApplicationContext context) {
			super(context);
		}

		@NonNull
		@Override
		public String getName() {
			return "OaklinScreen";
		}

		@ReactMethod
		public void setKeepAwake(boolean keepAwake) {
			Activity activity = getCurrentActivity();
			if (activity == null) return;
			activity.runOnUiThread(() -> {
				if (keepAwake) {
					activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
				} else {
					activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
				}
			});
		}
	}
}
