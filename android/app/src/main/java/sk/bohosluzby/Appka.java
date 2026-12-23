package sk.bohosluzby;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.util.Map;

/** Tá istá webová appka v okne. Keď web nie je dostupný, tie isté stránky sa podajú z APK. */
public class Appka extends Activity {
    private WebView w;
    private volatile boolean zoZalohy;
    private static final String PRIHLASENIE = "bohosluzby-rodina.cloudflareaccess.com";
    private static final Map<String, String> TYPY = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "webmanifest", "application/manifest+json", "png", "image/png", "woff2", "font/woff2");

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        w = new WebView(this); w.setBackgroundColor(getColor(R.color.znacka)); setContentView(w);
        WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        w.addJavascriptInterface(new Most(), "KalendarAndroid");
        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(Data.WEB) && !r.getUrl().getPath().endsWith(".apk")) return false;
                if (PRIHLASENIE.equals(r.getUrl().getHost())) return false; // prihlásenie kódom z e-mailu ostáva v appke
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* bez prehliadača */ }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (!zoZalohy || !u.startsWith(Data.WEB)) return null;
                String cesta = r.getUrl().getPath().substring(Uri.parse(Data.WEB).getPath().length()); if (cesta.isEmpty()) cesta = "index.html";
                try { return new WebResourceResponse(TYPY.getOrDefault(cesta.substring(cesta.lastIndexOf('.') + 1), "application/octet-stream"), cesta.matches(".*(png|woff2)$") ? null : "utf-8", getAssets().open(cesta)); }
                catch (IOException e) { return null; }
            }
            // Záloha z APK len keď nejde náš web (bez siete, chyba servera), nie pri chybe na prihlasovacej stránke.
            private void zaloha(WebView v, WebResourceRequest r) { if (r.isForMainFrame() && !zoZalohy && r.getUrl().toString().startsWith(Data.WEB)) { zoZalohy = true; v.post(() -> v.loadUrl(Data.WEB)); } }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { zaloha(v, r); }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (e.getStatusCode() >= 500) zaloha(v, r); }
        });
        w.loadUrl(Data.WEB); Stahovac.naplanuj(this);
    }
    @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else super.onBackPressed(); }
    @Override protected void onResume() {
        super.onResume(); w.onResume(); Widget.prekresliVsetky(this);
        if (zoZalohy && w.getUrl() != null) { zoZalohy = false; w.loadUrl(Data.WEB); } // skús znova živý web
    }
    @Override protected void onPause() { w.onPause(); CookieManager.getInstance().flush(); super.onPause(); } // prihlásenie prežije zabitie appky

    /** Volá webová stránka: tlačidlo „Pridať widget“. */
    private final class Most {
        @JavascriptInterface public boolean pridajWidget() {
            AppWidgetManager m = getSystemService(AppWidgetManager.class);
            return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(Appka.this, Widget.class), null, null);
        }
    }
}
