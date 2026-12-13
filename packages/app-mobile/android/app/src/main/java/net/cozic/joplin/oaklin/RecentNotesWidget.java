package net.cozic.joplin.oaklin;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.text.format.DateUtils;
import android.view.View;
import android.widget.RemoteViews;

import net.cozic.joplin.MainActivity;
import net.cozic.joplin.R;

import org.json.JSONArray;
import org.json.JSONObject;

// Oaklin: home screen widget with the recently opened notes and a button for a new note
public class RecentNotesWidget extends AppWidgetProvider {
	static final String PREFERENCES = "oaklin_widget";
	static final String KEY_NOTES = "recentNotes";

	private static final int[] ROWS = { R.id.oaklin_widget_row1, R.id.oaklin_widget_row2, R.id.oaklin_widget_row3, R.id.oaklin_widget_row4 };
	private static final int[] TITLES = { R.id.oaklin_widget_title1, R.id.oaklin_widget_title2, R.id.oaklin_widget_title3, R.id.oaklin_widget_title4 };
	private static final int[] TIMES = { R.id.oaklin_widget_time1, R.id.oaklin_widget_time2, R.id.oaklin_widget_time3, R.id.oaklin_widget_time4 };

	@Override
	public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
		updateAll(context, manager, ids);
	}

	private static PendingIntent openUrl(Context context, String url, int requestCode) {
		Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url), context, MainActivity.class);
		intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
		return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
	}

	static void updateAll(Context context, AppWidgetManager manager, int[] ids) {
		RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.oaklin_widget);
		views.setOnClickPendingIntent(R.id.oaklin_widget_new, openUrl(context, "joplin://oaklin/new-note", 1));
		views.setOnClickPendingIntent(R.id.oaklin_widget_header, openUrl(context, "joplin://oaklin/open", 2));

		JSONArray notes;
		try {
			notes = new JSONArray(context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getString(KEY_NOTES, "[]"));
		} catch (Exception error) {
			notes = new JSONArray();
		}

		views.setViewVisibility(R.id.oaklin_widget_empty, notes.length() == 0 ? View.VISIBLE : View.GONE);
		for (int i = 0; i < ROWS.length; i++) {
			JSONObject note = notes.optJSONObject(i);
			if (note == null) {
				views.setViewVisibility(ROWS[i], View.GONE);
				continue;
			}
			views.setViewVisibility(ROWS[i], View.VISIBLE);
			views.setTextViewText(TITLES[i], note.optString("title", ""));
			long time = note.optLong("time", 0);
			views.setTextViewText(TIMES[i], time > 0 ? DateUtils.getRelativeTimeSpanString(time, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS, DateUtils.FORMAT_ABBREV_RELATIVE) : "");
			String url = "joplin://x-callback-url/openNote?id=" + Uri.encode(note.optString("id", ""));
			views.setOnClickPendingIntent(ROWS[i], openUrl(context, url, 10 + i));
		}

		for (int id : ids) manager.updateAppWidget(id, views);
	}
}
