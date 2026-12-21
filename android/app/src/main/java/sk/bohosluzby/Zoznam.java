package sk.bohosluzby;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.List;
import org.json.JSONObject;

/** Posuvný program vo vyššom widgete. Ťuk na riadok zvolí jeho deň. */
public class Zoznam extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Tovaren(getApplicationContext(), i.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)); }

    private static final class Tovaren implements RemoteViewsFactory {
        private final Context c; private final int id; private List<Data.Sluzba> s = List.of(); private int[] f;
        Tovaren(Context c, int id) { this.c = c; this.id = id; }
        @Override public void onCreate() { onDataSetChanged(); }
        @Override public void onDataSetChanged() {
            JSONObject d = Data.nacitaj(c); String o = Data.obrad(c, id); JSONObject x = Data.den(d, o, Data.zvoleny(c, id));
            f = Data.farby(c, d, x == null ? "" : x.optString("f")); s = Data.odZajtra(d, o);
        }
        @Override public void onDestroy() {}
        @Override public int getCount() { return s.size(); }
        @Override public RemoteViews getViewAt(int i) {
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.riadok);
            if (i >= s.size()) return r;
            Data.Sluzba x = s.get(i);
            r.setInt(R.id.znacka, "setColorFilter", f[4]); r.setTextColor(R.id.kedy, f[5]); r.setTextViewText(R.id.kedy, Data.den(x.den) + " " + Data.dm(x.den) + "\n" + x.cas);
            r.setTextViewText(R.id.co, x.co); r.setTextColor(R.id.co, f[2]); r.setTextViewText(R.id.kde, x.kde); r.setTextColor(R.id.kde, f[3]);
            r.setOnClickFillInIntent(R.id.riadok, new Intent().putExtra("den", x.den.toString()));
            return r;
        }
        @Override public RemoteViews getLoadingView() { return new RemoteViews(c.getPackageName(), R.layout.riadok); }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
