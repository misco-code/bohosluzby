package sk.bohosluzby;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Bundle;
import android.util.SizeF;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import java.util.List;

/** Iba skúšobná zostava: ukáže skutočný widget v zadanej veľkosti (am start … --ei s 340 --ei v 420). Vyžaduje `appwidget grantbind`. */
public class Skuska extends Activity {
    private AppWidgetHost host;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        int s = getIntent().getIntExtra("s", 340), v = getIntent().getIntExtra("v", 420); float d = getResources().getDisplayMetrics().density;
        AppWidgetManager m = AppWidgetManager.getInstance(this); host = new AppWidgetHost(this, 7); host.deleteHost(); host = new AppWidgetHost(this, 7);
        int id = host.allocateAppWidgetId(); ComponentName k = new ComponentName(this, Widget.class);
        if (!m.bindAppWidgetIdIfAllowed(id, k)) throw new IllegalStateException("chýba grantbind");
        AppWidgetHostView w = host.createView(this, id, m.getAppWidgetInfo(id));
        if (android.os.Build.VERSION.SDK_INT >= 31) w.updateAppWidgetSize(new Bundle(), List.of(new SizeF(s, v))); else w.updateAppWidgetSize(null, s, v, s, v);
        w.setPadding(0, 0, 0, 0);
        LinearLayout l = new LinearLayout(this); l.setPadding(20, 20, 20, 20); l.setBackgroundColor(0xFF8899AA); l.addView(w, new LinearLayout.LayoutParams((int) (s * d), (int) (v * d)));
        setContentView(l, new FrameLayout.LayoutParams(-1, -1)); host.startListening();
    }
    @Override protected void onDestroy() { host.stopListening(); super.onDestroy(); }
}
