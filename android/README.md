# Android appka s widgetom

Tá istá webová appka v okne + skutočný widget na plochu. Čistá Java, žiadne knižnice. Android 8.0 a novší.

- **Dáta:** widget sťahuje `data/widget.json` hneď po pridaní a potom približne každé 4 hodiny. Nič nepočíta, len kreslí. Bez siete použije posledný stiahnutý program, po inštalácii ten zabalený v APK.
- **Webové zmeny netreba znovu inštalovať.** Nové APK treba len pri zmene v tomto priečinku.

## Nové vydanie
1. V `app/build.gradle` zvýš `versionCode` a `versionName` a pushni. Workflow „Android appka“ zostaví APK, vyskúša widget v emulátoroch (Android 14 a 9) a výsledok aj snímky dá do vetvy `zostavenie`.
2. Workflow APK hneď po zostavení podpíše a emulátory skúšajú práve podpísané APK. Keď obe skúšky prejdú, commitne ho do `docs/android/bohosluzby.apk` a spustí zverejnenie na Cloudflare.
   Kľúč je len v tajomstvách repa `ANDROID_KEYSTORE` (PKCS12 v base64) a `ANDROID_KEYSTORE_HESLO`; nikde inde nie je.
3. Kto má appku nainštalovanú, stiahne si nové APK zo stránky s návodom a nainštaluje ho cez staré.

Kľúč vznikol 23. 12. 2026 (APK 1.1); APK 1.0 bolo podpísané iným kľúčom, takže 1.0 treba raz odinštalovať.
Keby sa tajomstvá stratili, nový kľúč znamená to isté: každý appku raz odinštaluje a nainštaluje nanovo.

**Zdroje:** appka otvára `https://bohosluzby.rodina-2b4.workers.dev/` (za prihlásením Cloudflare Access, prihlásenie ostáva v okne appky).
Widget sa prihlásiť nevie, preto `data/widget.json` sťahuje z `raw.githubusercontent.com` (verejné repo, len program bez mien a úmyslov).
