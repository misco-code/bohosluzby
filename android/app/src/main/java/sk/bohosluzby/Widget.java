package sk.bohosluzby;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.ZoneId;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget na plochu, rozložený ako appka. Podľa výšky ukáže: iba deň → + prepínače a sviatok → + záložky Program, Kalendár, Sviatky. */
public class Widget extends AppWidgetProvider {
    static final String KROK = "sk.bohosluzby.KROK", DNES = "sk.bohosluzby.DNES", OBRAD = "sk.bohosluzby.OBRAD", DEN = "sk.bohosluzby.DEN", MESIAC = "mesiac", ZALOZKA = "sk.bohosluzby.ZALOZKA", POLNOC = "sk.bohosluzby.POLNOC";
    static final int MAX_DNI = 395; // údaje siahajú 400 dní od zostavenia súboru, ten môže byť pár dní starý

    static void prekresliVsetky(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, Widget.class))) prekresli(c, m, id);
    }

    @Override public void onEnabled(Context c) { Stahovac.naplanuj(c); }
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) prekresli(c, m, id);
        Stahovac.naplanuj(c); naplanujPolnoc(c);
    }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { prekresli(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) {
        SharedPreferences.Editor e = Data.pamat(c).edit();
        for (int id : ids) e.remove("obrad" + id).remove("rk" + id).remove("zalozka" + id).remove("den" + id).remove("kedy" + id);
        e.apply();
    }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction(); int id = i.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0);
        if (POLNOC.equals(a)) { prekresliVsetky(c); naplanujPolnoc(c); return; }
        boolean hore = false;
        if (KROK.equals(a)) chod(c, id, Data.zvoleny(c, id).plusDays(i.getIntExtra("o", 0)));
        else if (DEN.equals(a) && i.hasExtra(MESIAC)) { // šípky v kalendári: prvý deň mesiaca, v tomto mesiaci dnešok (ako appka)
            LocalDate p = Data.zvoleny(c, id).withDayOfMonth(1).plusMonths(i.getIntExtra(MESIAC, 0)), dnes = Data.dnes();
            chod(c, id, p.equals(dnes.withDayOfMonth(1)) ? dnes : p);
        } else if (DNES.equals(a)) Data.zvol(c, id, Data.dnes());
        else if (DEN.equals(a) && i.hasExtra("den")) chod(c, id, LocalDate.parse(i.getStringExtra("den")));
        else if (ZALOZKA.equals(a)) { Data.pamat(c).edit().putString("zalozka" + id, i.getStringExtra("zalozka")).apply(); hore = true; }
        else if (OBRAD.equals(a)) {
            // RK má dve farnosti; tlačidlo RK sa vráti k naposledy zvolenej.
            String chce = i.getStringExtra("obrad"), teraz = Data.obrad(c, id); SharedPreferences.Editor e = Data.pamat(c).edit();
            if (teraz.startsWith("RK")) e.putString("rk" + id, teraz);
            if ("RK?".equals(chce)) chce = Data.pamat(c).getString("rk" + id, "RK"); else if (chce.startsWith("RK")) e.putString("rk" + id, chce);
            e.putString("obrad" + id, chce).apply(); hore = true;
        }
        else { super.onReceive(c, i); return; }
        prekresli(c, AppWidgetManager.getInstance(c), id, hore);
    }

    private static void chod(Context c, int id, LocalDate d) {
        LocalDate dnes = Data.dnes(), od = Data.najskor(dnes), po = dnes.plusDays(MAX_DNI);
        Data.zvol(c, id, d.isBefore(od) ? od : d.isAfter(po) ? po : d);
    }

    /** Krátko po polnoci sa posunie „dnes“. Nepresný budík stačí, zobudí sa s telefónom. */
    static void naplanujPolnoc(Context c) {
        long kedy = Data.dnes().plusDays(1).atStartOfDay(ZoneId.of("Europe/Bratislava")).plusSeconds(20).toInstant().toEpochMilli();
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Widget.class).setAction(POLNOC), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        c.getSystemService(AlarmManager.class).set(AlarmManager.RTC, kedy, p);
    }

    private static PendingIntent klik(Context c, int id, String akcia, String kluc, Object hodnota) {
        Intent i = new Intent(c, Widget.class).setAction(akcia).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).setData(Uri.parse("w:" + id + "/" + akcia + "/" + hodnota));
        if (hodnota instanceof Integer) i.putExtra(kluc, (Integer) hodnota); else if (hodnota != null) i.putExtra(kluc, (String) hodnota);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void bublina(RemoteViews v, int podklad, int kriz, int text, boolean zvolena, int[] f) {
        v.setImageViewResource(podklad, zvolena ? R.drawable.bublina : R.drawable.obrys); v.setInt(podklad, "setColorFilter", zvolena ? f[4] : f[2]);
        int pismo = zvolena ? f[5] : f[2]; if (kriz != 0) v.setInt(kriz, "setColorFilter", pismo); v.setTextColor(text, pismo);
    }

    private static void zalozka(Context c, RemoteViews v, int id, int kde, int text, int ciara, String ktora, String popis, String zvolena, int[] f) {
        boolean je = ktora.equals(zvolena);
        v.setTextColor(text, je ? f[2] : f[3]); v.setInt(ciara, "setColorFilter", f[4]); v.setViewVisibility(ciara, je ? View.VISIBLE : View.INVISIBLE);
        v.setContentDescription(kde, popis + (je ? ", zvolená záložka" : ", záložka")); v.setOnClickPendingIntent(kde, klik(c, id, ZALOZKA, "zalozka", ktora));
    }

    static void prekresli(Context c, AppWidgetManager m, int id) { prekresli(c, m, id, false); }
    private static void prekresli(Context c, AppWidgetManager m, int id, boolean hore) {
        Bundle o = m.getAppWidgetOptions(id);
        boolean naSirku = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        int vyska = o.getInt(naSirku ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        int sirka = o.getInt(naSirku ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        if (vyska == 0) vyska = 280; if (sirka == 0) sirka = 300;
        JSONObject d = Data.nacitaj(c); String obrad = Data.obrad(c, id); LocalDate dnes = Data.dnes(), den = Data.zvoleny(c, id);
        JSONObject x = Data.den(d, obrad, den); int[] f = Data.farby(c, d, x == null ? "" : x.optString("f"));
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);

        // Miesto (dp): okraje 20, deň 48 + 6, riadok služby ~24, svätec ~22/riadok, vrch 42, farnosť 40, hlava ~48. Zvyšok patrí záložkám.
        float mierka = Math.max(1f, c.getResources().getConfiguration().fontScale);
        int volne = vyska - 20 - 54; boolean vrch = volne >= 42 + 24 * mierka, hlava, svatec; if (vrch) volne -= 42;
        boolean farnost = vrch && obrad.startsWith("RK") && volne >= 40 + 24 * mierka; if (farnost) volne -= 40;
        // Záložky majú prednosť a nezávisia od zvoleného dňa: nesmú zmiznúť po ťuknutí na deň s viac omšami. 106 = záložky 50 + aspoň jeden riadok 56.
        boolean zoznam = vrch && volne >= 106 + 24 * mierka; if (zoznam) volne -= 106;
        JSONArray p = x == null ? null : x.optJSONArray("p"); int pocet = p == null ? 0 : p.length();
        hlava = volne >= (48 + 24) * mierka; if (hlava) volne -= Math.round(48 * mierka);
        svatec = volne >= (38 + 24 * Math.max(1, pocet)) * mierka && x != null && !x.optString("sv").isEmpty(); if (svatec) volne -= Math.round(38 * mierka);
        int zmesti = Math.max(vyska < 90 ? 0 : 1, (int) (volne / (24 * mierka))), ukaz = Math.min(pocet, zmesti); boolean viac = pocet > zmesti && zmesti > 1; if (viac) ukaz = zmesti - 1;

        v.setInt(R.id.plocha, "setColorFilter", f[0]); v.setInt(R.id.karta, "setColorFilter", f[1]);
        v.setViewVisibility(R.id.vrch, vrch ? View.VISIBLE : View.GONE);
        bublina(v, R.id.gk_b, R.id.gk_k, R.id.gk_t, obrad.equals("GK"), f); bublina(v, R.id.rk_b, R.id.rk_k, R.id.rk_t, obrad.startsWith("RK"), f);
        // Keď sa riadok s farnosťou nezmestí, prepína ju samo tlačidlo RK a ukazuje, ktorá platí.
        boolean rk = obrad.startsWith("RK"), juh = obrad.equals("RKJ"); v.setTextViewText(R.id.rk_t, juh && !farnost ? "Juh" : "RK");
        v.setContentDescription(R.id.rk, "Rímskokatolícky program" + (!rk || farnost ? "" : juh ? ", Trenčín-Juh. Ťuknutím prepneš na Drietomu" : ", Drietoma. Ťuknutím prepneš na Trenčín-Juh"));
        if (sirka < 250 * mierka) { // úzky widget: menšie písmo, aby sa farnosti a záložky zmestili
            int okraj = Math.round(8 * c.getResources().getDisplayMetrics().density);
            for (int t : new int[]{R.id.fd_t, R.id.fj_t}) { v.setTextViewTextSize(t, TypedValue.COMPLEX_UNIT_SP, 12); v.setViewPadding(t, okraj, 0, okraj, 0); }
            for (int t : new int[]{R.id.zp_t, R.id.zk_t, R.id.zs_t}) v.setTextViewTextSize(t, TypedValue.COMPLEX_UNIT_SP, 11);
        }
        v.setViewVisibility(R.id.farnost, farnost ? View.VISIBLE : View.GONE);
        bublina(v, R.id.fd_b, 0, R.id.fd_t, obrad.equals("RK"), f); bublina(v, R.id.fj_b, 0, R.id.fj_t, obrad.equals("RKJ"), f);
        v.setContentDescription(R.id.fd, "Farnosť Drietoma" + (obrad.equals("RK") ? ", zvolená" : "")); v.setContentDescription(R.id.fj, "Farnosť Trenčín-Juh" + (obrad.equals("RKJ") ? ", zvolená" : ""));
        v.setInt(R.id.dnes_b, "setColorFilter", f[2]); v.setTextColor(R.id.dnes_t, f[2]); v.setViewVisibility(R.id.dnes, den.equals(dnes) ? View.INVISIBLE : View.VISIBLE);
        v.setViewVisibility(R.id.hlava, hlava ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.obdobie, x == null ? "" : x.optString("o")); v.setTextColor(R.id.obdobie, f[3]);
        v.setTextViewText(R.id.sviatok, x == null ? "" : x.optString("s")); v.setTextColor(R.id.sviatok, f[2]);
        String datum = (den.equals(dnes) ? "dnes · " + Data.den(den) : Data.denCely(den)) + " " + Data.dm(den);
        String kratky = (den.equals(dnes) ? "dnes " : Data.den(den) + " ") + Data.dm(den);
        boolean uzky = sirka < 230 * mierka, drobny = !vrch && zmesti == 0;
        if (uzky) datum = kratky; else if (!vrch) datum = Data.skratka(obrad) + " · " + kratky;
        if (drobny) { JSONArray r = pocet > 0 ? p.optJSONArray(0) : null; datum = Data.skratka(obrad) + " · " + kratky + "\n" + (r == null ? x == null ? "Otvor appku" : x.optString("x") : r.optString(0) + " " + r.optString(1) + (pocet > 1 ? " +" + (pocet - 1) : "")); }
        v.setInt(R.id.datum, "setMaxLines", drobny ? 2 : 1); v.setTextViewTextSize(R.id.datum, TypedValue.COMPLEX_UNIT_SP, drobny || sirka < 200 * mierka ? 14 : uzky ? 17 : 20);
        boolean kraj = !den.isAfter(Data.najskor(dnes));
        v.setViewVisibility(R.id.vlavo, (drobny || uzky) && !den.isAfter(dnes) ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.datum, datum); v.setTextColor(R.id.datum, f[2]);
        v.setInt(R.id.vlavo, "setColorFilter", f[2]); v.setInt(R.id.vlavo, "setImageAlpha", kraj ? 80 : 255); v.setInt(R.id.vpravo, "setColorFilter", f[2]);
        v.setViewVisibility(R.id.svatec, svatec ? View.VISIBLE : View.GONE);
        if (svatec) { v.setTextViewText(R.id.svatec, x.optString("sv")); v.setTextColor(R.id.svatec, x.optInt("h") == 1 ? f[2] : f[3]); }

        v.removeAllViews(R.id.sluzby);
        for (int i = 0; i < ukaz; i++) {
            JSONArray r = p.optJSONArray(i); String kde = r.optString(2);
            v.addView(R.id.sluzby, sluzba(c, r.optString(0), r.optString(1) + (uzky || kde.isEmpty() ? "" : ", " + kde) + (pocet > 1 && zmesti == 1 ? "  +" + (pocet - 1) : ""), f[2], f[2]));
        }
        if (viac) v.addView(R.id.sluzby, sluzba(c, "", "+" + (pocet - ukaz) + " ďalšie", f[3], f[3]));
        if (pocet == 0 && zmesti > 0) v.addView(R.id.sluzby, sluzba(c, null, x == null ? "Otvor appku a načítaj program" : x.optString("x"), f[3], f[3]));

        v.setViewVisibility(R.id.spodok, zoznam ? View.VISIBLE : View.GONE);
        if (zoznam) {
            String z = Data.zalozka(c, id); v.setInt(R.id.karta2, "setColorFilter", f[1]); v.setInt(R.id.z_ciara, "setBackgroundColor", (f[3] & 0xFFFFFF) | 0x55000000);
            zalozka(c, v, id, R.id.zp, R.id.zp_t, R.id.zp_c, "program", "Program", z, f); zalozka(c, v, id, R.id.zk, R.id.zk_t, R.id.zk_c, "kalendar", "Kalendár", z, f); zalozka(c, v, id, R.id.zs, R.id.zs_t, R.id.zs_c, "sviatky", "Sviatky", z, f);
            if (hore) v.setScrollPosition(R.id.zoznam, 0);
            v.setRemoteAdapter(R.id.zoznam, new Intent(c, Zoznam.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).setData(Uri.parse("w:" + id)));
            Intent t = new Intent(c, Widget.class).setAction(DEN).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).setData(Uri.parse("w:" + id + "/zoznam"));
            v.setPendingIntentTemplate(R.id.zoznam, PendingIntent.getBroadcast(c, 0, t, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));
        }
        v.setOnClickPendingIntent(R.id.gk, klik(c, id, OBRAD, "obrad", "GK")); v.setOnClickPendingIntent(R.id.rk, klik(c, id, OBRAD, "obrad", !rk || farnost ? "RK?" : juh ? "RK" : "RKJ"));
        v.setOnClickPendingIntent(R.id.fd, klik(c, id, OBRAD, "obrad", "RK")); v.setOnClickPendingIntent(R.id.fj, klik(c, id, OBRAD, "obrad", "RKJ"));
        v.setOnClickPendingIntent(R.id.dnes, klik(c, id, DNES, null, null));
        v.setOnClickPendingIntent(R.id.vlavo, klik(c, id, KROK, "o", -1)); v.setOnClickPendingIntent(R.id.vpravo, klik(c, id, KROK, "o", 1));
        PendingIntent appka = PendingIntent.getActivity(c, 0, new Intent(c, Appka.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        for (int k : new int[]{R.id.datum, R.id.hlava, R.id.svatec, R.id.sluzby}) v.setOnClickPendingIntent(k, appka);
        m.updateAppWidget(id, v);
        if (zoznam) m.notifyAppWidgetViewDataChanged(id, R.id.zoznam);
    }

    private static RemoteViews sluzba(Context c, String cas, String co, int farbaCasu, int farbaTextu) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.sluzba);
        if (cas == null) r.setViewVisibility(R.id.cas, View.GONE); else r.setTextViewText(R.id.cas, cas);
        r.setTextColor(R.id.cas, farbaCasu); r.setTextViewText(R.id.co, co); r.setTextColor(R.id.co, farbaTextu);
        return r;
    }
}
