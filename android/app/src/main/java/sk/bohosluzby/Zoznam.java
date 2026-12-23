package sk.bohosluzby;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.text.SpannableString;
import android.text.style.StyleSpan;
import android.text.style.UnderlineSpan;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Obsah záložky vo vyššom widgete (Program, Kalendár, Sviatky), posúva sa. Ťuk na riadok alebo deň zvolí jeho deň. */
public class Zoznam extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Tovaren(getApplicationContext(), i.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)); }

    private static final int[] BUNKA = {R.id.b0, R.id.b1, R.id.b2, R.id.b3, R.id.b4, R.id.b5, R.id.b6}, KRUH = {R.id.k0, R.id.k1, R.id.k2, R.id.k3, R.id.k4, R.id.k5, R.id.k6},
        CISLO = {R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4, R.id.c5, R.id.c6}, BOD = {R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5, R.id.d6};

    private static final class Tovaren implements RemoteViewsFactory {
        private final Context c; private final int id; private List<Data.Sluzba> s = List.of(); private int[] f;
        private JSONObject d; private String obrad, zalozka; private LocalDate dnes, den, od; private int tyzdnov; // od = pondelok prvého ukázaného týždňa
        Tovaren(Context c, int id) { this.c = c; this.id = id; }
        @Override public void onCreate() { onDataSetChanged(); }
        @Override public void onDataSetChanged() {
            d = Data.nacitaj(c); obrad = Data.obrad(c, id); zalozka = Data.zalozka(c, id); dnes = Data.dnes(); den = Data.zvoleny(c, id); JSONObject x = Data.den(d, obrad, den);
            f = Data.farby(c, d, x == null ? "" : x.optString("f")); s = zalozka.equals("sviatky") ? Data.sviatky(d, obrad) : zalozka.equals("kalendar") ? List.of() : Data.odDnes(d, obrad);
            LocalDate prvy = den.withDayOfMonth(1), najskor = Data.najskor(dnes); if (prvy.isBefore(najskor)) prvy = najskor; // minulé týždne sa neukazujú
            od = prvy.minusDays(prvy.getDayOfWeek().getValue() - 1);
            tyzdnov = (int) (ChronoUnit.DAYS.between(od, den.withDayOfMonth(den.lengthOfMonth())) / 7) + 1;
        }
        @Override public void onDestroy() {}
        @Override public int getCount() { return zalozka.equals("kalendar") ? tyzdnov + 2 : s.isEmpty() ? 1 : s.size(); }
        @Override public RemoteViews getViewAt(int i) {
            if (zalozka.equals("kalendar")) return i == 0 ? mesiac() : i <= tyzdnov ? tyzden(od.plusDays((i - 1) * 7L)) : legenda();
            if (s.isEmpty()) return prazdne();
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.riadok);
            if (i >= s.size()) return r;
            Data.Sluzba x = s.get(i); boolean sv = zalozka.equals("sviatky");
            r.setInt(R.id.znacka, "setColorFilter", f[4]); r.setTextColor(R.id.kedy, f[5]);
            r.setTextViewText(R.id.kedy, sv ? Data.dm(x.den) + "\n" + x.den.getYear() : Data.den(x.den) + " " + Data.dm(x.den) + "\n" + x.cas);
            r.setTextViewText(R.id.co, x.co); r.setTextColor(R.id.co, f[2]);
            r.setTextViewText(R.id.kde, sv ? Data.denCely(x.den) + " · " + Data.oDni(ChronoUnit.DAYS.between(dnes, x.den)) + (x.kde.isEmpty() ? "" : "\n" + x.kde) : x.kde);
            // Spojený názov a poznámka o prednosti potrebujú viac riadkov.
            r.setInt(R.id.co, "setMaxLines", sv ? 2 : 1); r.setInt(R.id.kde, "setMaxLines", sv ? 3 : 1);
            r.setTextColor(R.id.kde, f[3]);
            r.setOnClickFillInIntent(R.id.riadok, new Intent().putExtra("den", x.den.toString()));
            return r;
        }

        private RemoteViews prazdne() {
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.prazdne);
            r.setTextViewText(R.id.prazdne, zalozka.equals("sviatky") ? "Sviatky sa načítajú, keď bude internet." : "Nový program ešte nie je zverejnený."); r.setTextColor(R.id.prazdne, f[3]);
            return r;
        }

        private RemoteViews mesiac() {
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.mesiac); LocalDate prvy = den.withDayOfMonth(1);
            r.setTextViewText(R.id.mesiac, Data.MESIACE[den.getMonthValue() - 1] + " " + den.getYear()); r.setTextColor(R.id.mesiac, f[2]);
            sipka(r, R.id.m_vlavo, -1, prvy.isAfter(dnes)); sipka(r, R.id.m_vpravo, 1, !prvy.plusMonths(1).isAfter(dnes.plusDays(Widget.MAX_DNI)));
            int[] t = {R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5, R.id.t6};
            for (int i = 0; i < 7; i++) { r.setTextViewText(t[i], Data.DNI[i]); r.setTextColor(t[i], f[3]); }
            return r;
        }
        private void sipka(RemoteViews r, int ktora, int o, boolean da) {
            r.setInt(ktora, "setColorFilter", f[2]); r.setInt(ktora, "setImageAlpha", da ? 255 : 80);
            r.setOnClickFillInIntent(ktora, da ? new Intent().putExtra(Widget.MESIAC, o) : new Intent()); // riadky sa recyklujú, preto treba prepísať aj neaktívnu
        }

        private RemoteViews tyzden(LocalDate po) {
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.tyzden);
            for (int i = 0; i < 7; i++) {
                LocalDate n = po.plusDays(i); boolean je = n.getMonthValue() == den.getMonthValue(), zvoleny = n.equals(den), dnesny = n.equals(dnes);
                JSONObject x = je ? Data.den(d, obrad, n) : null; JSONArray p = x == null ? null : x.optJSONArray("p");
                boolean hl = x != null && x.optInt("h") == 1, ma = p != null && p.length() > 0; String cislo = je ? String.valueOf(n.getDayOfMonth()) : "";
                SpannableString t = new SpannableString(cislo);
                if (hl || dnesny) t.setSpan(new StyleSpan(Typeface.BOLD), 0, cislo.length(), 0);
                if (dnesny) t.setSpan(new UnderlineSpan(), 0, cislo.length(), 0);
                r.setTextViewText(CISLO[i], t); r.setTextColor(CISLO[i], zvoleny ? f[5] : n.isBefore(dnes) ? (f[2] & 0xFFFFFF) | 0x8C000000 : f[2]);
                r.setInt(KRUH[i], "setColorFilter", f[4]); r.setViewVisibility(KRUH[i], zvoleny ? View.VISIBLE : View.INVISIBLE);
                r.setImageViewResource(BOD[i], hl ? R.drawable.bod : R.drawable.bod_obrys); r.setInt(BOD[i], "setColorFilter", f[2]); r.setViewVisibility(BOD[i], hl || ma ? View.VISIBLE : View.INVISIBLE);
                r.setContentDescription(BUNKA[i], !je ? "" : Data.dm(n) + " " + Data.denCely(n) + (dnesny ? ", dnes" : "") + (zvoleny ? ", zvolený" : "") + (hl ? ", sviatok" : "") + (ma ? ", bohoslužby" : ""));
                r.setOnClickFillInIntent(BUNKA[i], je ? new Intent().putExtra("den", n.toString()) : new Intent()); r.setViewVisibility(BUNKA[i], je ? View.VISIBLE : View.INVISIBLE);
            }
            return r;
        }

        private RemoteViews legenda() {
            RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.legenda);
            r.setInt(R.id.l_s, "setColorFilter", f[2]); r.setInt(R.id.l_b, "setColorFilter", f[2]); r.setTextColor(R.id.l_st, f[3]); r.setTextColor(R.id.l_bt, f[3]);
            return r;
        }

        @Override public RemoteViews getLoadingView() { return new RemoteViews(c.getPackageName(), R.layout.prazdne); }
        @Override public int getViewTypeCount() { return 5; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
