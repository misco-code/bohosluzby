package sk.bohosluzby;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.TreeSet;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Hotové dni z widget.json: posledná stiahnutá verzia, inak tá, čo je zabalená v APK. Nič sa tu nepočíta. */
final class Data {
    // Stránka je za prihlásením (Cloudflare Access), appka sa prihlási v okne. Widget sa prihlásiť nevie,
    // preto údaje berie z verejného repa, kde sú aj tak všetky docs/data (bez mien a úmyslov).
    static final String WEB = "https://bohosluzby.rodina-2b4.workers.dev/";
    static final String ZDROJ = "https://raw.githubusercontent.com/misco-code/bohosluzby/main/docs/";
    private static final String SUBOR = "widget.json";
    static final String[] DNI = {"po", "ut", "st", "št", "pi", "so", "ne"}, MESIACE = {"január", "február", "marec", "apríl", "máj", "jún", "júl", "august", "september", "október", "november", "december"};
    private static final String[] DNI_CELE = {"pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota", "nedeľa"};

    static LocalDate dnes() { return LocalDate.now(ZoneId.of("Europe/Bratislava")); }
    static String dm(LocalDate d) { return d.getDayOfMonth() + ". " + d.getMonthValue() + "."; }
    static String den(LocalDate d) { return DNI[d.getDayOfWeek().getValue() - 1]; }
    static String denCely(LocalDate d) { return DNI_CELE[d.getDayOfWeek().getValue() - 1]; }

    static String oDni(long n) { return n == 0 ? "dnes" : n == 1 ? "zajtra" : "o " + n + (n < 5 ? " dni" : " dní"); }
    /** Prvý deň, na ktorý sa dá vrátiť: začiatok tohto týždňa, ale nie pred začiatkom mesiaca (ako docs/app.js). */
    static LocalDate najskor(LocalDate dnes) {
        LocalDate p = dnes.minusDays(dnes.getDayOfWeek().getValue() - 1), m = dnes.withDayOfMonth(1);
        return p.isBefore(m) ? m : p;
    }

    static String text(InputStream in) throws IOException {
        try (InputStream i = in; ByteArrayOutputStream o = new ByteArrayOutputStream()) {
            byte[] b = new byte[8192];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return new String(o.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** Overí a uloží stiahnutý súbor. Neplatný obsah (napr. chybová stránka) starý program neprepíše. */
    static void uloz(Context c, String json) throws IOException, JSONException {
        JSONObject o = new JSONObject(json);
        if (o.getInt("v") != 1 || o.getJSONObject("GK").getJSONObject("dni").length() == 0 || o.getJSONObject("RK").getJSONObject("dni").length() == 0) throw new JSONException("neúplný súbor");
        File novy = new File(c.getFilesDir(), SUBOR + ".tmp");
        try (FileOutputStream f = new FileOutputStream(novy)) { f.write(json.getBytes(StandardCharsets.UTF_8)); }
        if (!novy.renameTo(new File(c.getFilesDir(), SUBOR))) throw new IOException("premenovanie zlyhalo");
    }

    private static JSONObject pamatany; private static long pamatanyZ = -1;
    /** Súbor má vyše 200 kB a kreslí sa po každom ťuknutí, preto sa rozoberie len raz, kým sa nezmení. */
    static synchronized JSONObject nacitaj(Context c) {
        long z = new File(c.getFilesDir(), SUBOR).lastModified(); // 0, keď ešte nie je stiahnutý
        if (pamatany == null || z != pamatanyZ) { pamatany = precitaj(c); pamatanyZ = z; }
        return pamatany;
    }

    private static JSONObject precitaj(Context c) {
        JSONObject zabaleny = null, stiahnuty = null;
        try { zabaleny = new JSONObject(text(c.getAssets().open("data/" + SUBOR))); } catch (IOException | JSONException e) { /* bez zálohy */ }
        File f = new File(c.getFilesDir(), SUBOR);
        if (f.exists()) try { stiahnuty = new JSONObject(text(new FileInputStream(f))); } catch (IOException | JSONException e) { /* použije sa záloha */ }
        if (stiahnuty == null) return zabaleny;
        // Po aktualizácii APK môže byť zabalená verzia novšia než dávno stiahnutá.
        return zabaleny != null && zabaleny.optString("vytvorene").compareTo(stiahnuty.optString("vytvorene")) > 0 ? zabaleny : stiahnuty;
    }

    static JSONObject den(JSONObject d, String obrad, LocalDate kedy) {
        JSONObject o = d == null ? null : d.optJSONObject(obrad); // starší súbor nemusí mať RKJ
        return o == null ? null : o.optJSONObject("dni").optJSONObject(kedy.toString());
    }

    static final class Sluzba { LocalDate den; String cas, co, kde; }

    /** Program odo dneška, ako v appke. */
    static List<Sluzba> odDnes(JSONObject d, String obrad) {
        List<Sluzba> von = new ArrayList<>();
        if (d == null || d.optJSONObject(obrad) == null) return von;
        JSONObject dni = d.optJSONObject(obrad).optJSONObject("dni");
        TreeSet<String> kluce = new TreeSet<>();
        for (Iterator<String> i = dni.keys(); i.hasNext(); ) kluce.add(i.next());
        for (String k : kluce.tailSet(dnes().toString())) {
            JSONArray p = dni.optJSONObject(k).optJSONArray("p");
            for (int i = 0; p != null && i < p.length(); i++) {
                JSONArray r = p.optJSONArray(i); Sluzba s = new Sluzba();
                s.den = LocalDate.parse(k); s.cas = r.optString(0); s.co = r.optString(1); s.kde = r.optString(2); von.add(s);
            }
        }
        return von;
    }

    /** Sviatky na rok dopredu; Sluzba.co je názov, kde poznámka o prednosti (väčšinou prázdna). */
    static List<Sluzba> sviatky(JSONObject d, String obrad) {
        List<Sluzba> von = new ArrayList<>(); LocalDate dnes = dnes();
        JSONArray a = d == null || d.optJSONObject(obrad) == null ? null : d.optJSONObject(obrad).optJSONArray("sviatky"); // starší súbor ich nemá
        for (int i = 0; a != null && i < a.length(); i++) {
            Sluzba s = new Sluzba(); s.den = LocalDate.parse(a.optJSONArray(i).optString(0)); s.co = a.optJSONArray(i).optString(1); s.kde = a.optJSONArray(i).optString(2);
            if (!s.den.isBefore(dnes) && !s.den.isAfter(dnes.plusDays(366))) von.add(s);
        }
        return von;
    }

    /** Poradie farieb: plocha, karta, písmo, jemné, značka, písmo na značke. */
    static int[] farby(Context c, JSONObject d, String farba) {
        boolean noc = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int[] von = {0xFF3B2C20, 0xFF2B2017, 0xFFF2D27A, 0xFFE6D39E, 0xFFE9C46A, 0xFF2B1D05};
        JSONObject f = d == null ? null : d.optJSONObject("farby").optJSONObject(farba);
        JSONArray a = f == null ? null : f.optJSONArray(noc ? "d" : "l");
        for (int i = 0; a != null && i < von.length; i++) von[i] = Color.parseColor(a.optString(i));
        return von;
    }

    // Stav každého widgetu: obrad a zvolený deň. Zvolený deň platí len v deň, keď bol zvolený; ráno je vždy „dnes“.
    static SharedPreferences pamat(Context c) { return c.getSharedPreferences("widget", Context.MODE_PRIVATE); }
    static String obrad(Context c, int id) { return pamat(c).getString("obrad" + id, "GK"); } // GK, RK (Drietoma) alebo RKJ (Trenčín-Juh)
    static String zalozka(Context c, int id) { return pamat(c).getString("zalozka" + id, "program"); } // program, kalendar, sviatky
    static String skratka(String obrad) { return obrad.equals("RKJ") ? "RK Juh" : obrad; }
    static LocalDate zvoleny(Context c, int id) {
        String s = pamat(c).getString("den" + id, null), kedy = pamat(c).getString("kedy" + id, null);
        LocalDate d = dnes();
        if (s == null || !d.toString().equals(kedy)) return d;
        LocalDate z = LocalDate.parse(s);
        return z.isBefore(najskor(d)) ? d : z;
    }
    static void zvol(Context c, int id, LocalDate d) { pamat(c).edit().putString("den" + id, d.toString()).putString("kedy" + id, dnes().toString()).apply(); }

    private Data() {}
}
