package net.cozic.joplin.oaklin;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;

import androidx.annotation.NonNull;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.uimanager.ViewManager;

import java.util.Collections;
import java.util.List;

// Oaklin: hands the recently opened notes to the home screen widget
public class WidgetPackage implements ReactPackage {

	@NonNull
	@Override
	public List<NativeModule> createNativeModules(@NonNull ReactApplicationContext reactContext) {
		return Collections.singletonList(new WidgetModule(reactContext));
	}

	@NonNull
	@Override
	public List<ViewManager> createViewManagers(@NonNull ReactApplicationContext reactContext) {
		return Collections.emptyList();
	}

	public static class WidgetModule extends ReactContextBaseJavaModule {
		public WidgetModule(@NonNull ReactApplicationContext context) {
			super(context);
		}

		@NonNull
		@Override
		public String getName() {
			return "OaklinWidget";
		}

		@ReactMethod
		public void setRecentNotes(String json) {
			Context context = getReactApplicationContext();
			context.getSharedPreferences(RecentNotesWidget.PREFERENCES, Context.MODE_PRIVATE)
				.edit().putString(RecentNotesWidget.KEY_NOTES, json).apply();
			AppWidgetManager manager = AppWidgetManager.getInstance(context);
			int[] ids = manager.getAppWidgetIds(new ComponentName(context, RecentNotesWidget.class));
			if (ids.length > 0) RecentNotesWidget.updateAll(context, manager, ids);
		}
	}
}
