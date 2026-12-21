#!/usr/bin/env bash
# Skúška v emulátore: nainštaluje skúšobnú zostavu, ukáže widget vo viacerých veľkostiach, ťuká doň a robí snímky.
set -ex
S=${1:-snimky}; mkdir -p $S; P=sk.bohosluzby
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell appwidget grantbind --package $P --user 0
adb shell settings put global window_animation_scale 0; adb shell settings put global transition_animation_scale 0; adb shell settings put global animator_duration_scale 0
adb logcat -c
snimka(){ sleep "${2:-3}"; adb exec-out screencap -p > "$S/$1.png"; }
widget(){ adb shell am start -S -W -n $P/.Skuska --ei s "$1" --ei v "$2"; }
ukaz(){ # ťukne na prvok podľa popisu alebo textu (v skutočnom widgete)
  adb exec-out uiautomator dump /dev/tty > ui.xml; python3 - "$1" <<'PY' > bod.txt
import re,sys
t=open("ui.xml",encoding="utf8").read()
m=re.search(r'<node[^>]*(?:content-desc|text)="'+re.escape(sys.argv[1])+r'[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',t)
a=list(map(int,m.groups()));print((a[0]+a[2])//2,(a[1]+a[3])//2)
PY
  adb shell input tap $(cat bod.txt); }
widget 340 480; snimka widget-velky 5
ukaz "Nasledujúci deň"; sleep 1; ukaz "Nasledujúci deň"; sleep 1; ukaz "Nasledujúci deň"; sleep 1; ukaz "Nasledujúci deň"; snimka widget-plus4
ukaz "Rímskokatolícky program"; snimka widget-rk
ukaz "Späť na dnes"; snimka widget-rk-dnes
adb shell cmd uimode night yes || true; widget 340 330; snimka widget-stredny-tmavy; widget 340 200; snimka widget-nizky; widget 200 74; snimka widget-maly
adb shell cmd uimode night no || true; widget 180 300; snimka widget-uzky
adb shell settings put system font_scale 1.3; widget 300 420; snimka widget-velke-pismo; adb shell settings put system font_scale 1.0
adb shell am start -S -W -n $P/.Appka; snimka appka 12
adb logcat -d -s Bohosluzby AndroidRuntime AppWidgetHostView RemoteViews > $S/log.txt
if grep -q "FATAL EXCEPTION" $S/log.txt; then exit 1; fi
