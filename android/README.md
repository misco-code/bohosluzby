# Android appka s widgetom

Tá istá webová appka v okne + skutočný widget na plochu. Čistá Java, žiadne knižnice. Android 8.0 a novší.

- **Dáta:** widget sťahuje `data/widget.json` hneď po pridaní a potom približne každé 4 hodiny. Nič nepočíta, len kreslí. Bez siete použije posledný stiahnutý program, po inštalácii ten zabalený v APK.
- **Webové zmeny netreba znovu inštalovať.** Nové APK treba len pri zmene v tomto priečinku.

## Nové vydanie
1. V `app/build.gradle` zvýš `versionCode` a `versionName` a pushni. Workflow „Android appka“ zostaví APK, vyskúša widget v emulátoroch (Android 14 a 9) a výsledok aj snímky dá do vetvy `zostavenie`.
2. Podpíš ho **tým istým kľúčom** ako predtým (súbor `bohosluzby.keystore`, heslo má vlastník; v repe zámerne nie sú):
   `apksigner sign --ks bohosluzby.keystore --out docs/android/bohosluzby.apk app-release-unsigned.apk`
3. Commitni `docs/android/bohosluzby.apk`. Kto má appku nainštalovanú, stiahne si nové APK zo stránky s návodom a nainštaluje ho cez staré.

Bez pôvodného kľúča sa appka nedá aktualizovať: každý by ju musel odinštalovať a nainštalovať nanovo.
