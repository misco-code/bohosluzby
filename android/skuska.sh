#!/usr/bin/env bash
# Skúška v emulátore: nainštaluje skúšobnú zostavu, ukáže widget vo viacerých veľkostiach, ťuká doň a robí snímky.
set -ex
S=${1:-snimky}; mkdir -p $S; P=sk.bohosluzby
A=docs/android/bohosluzby.apk # to, čo si rodina naozaj sťahuje: dá sa nainštalovať a spustiť?
if [ -f $A ]; then adb install -r $A; adb shell am start -W -n $P/.Appka; sleep 8; adb shell pidof $P; adb exec-out screencap -p > "$S/podpisana.png"; adb uninstall $P; fi
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell appwidget grantbind --package $P --user 0
adb shell settings put global window_animation_scale 0; adb shell settings put global transition_animation_scale 0; adb shell settings put global animator_duration_scale 0
adb shell settings put global hide_error_dialogs 1; sleep 30 # emulátor sa po štarte ešte zbiera
adb logcat -c
trap 'adb logcat -d -s Bohosluzby AndroidRuntime AppWidgetHostView RemoteViews > $S/log.txt; adb exec-out screencap -p > $S/koniec.png' EXIT # aj pri zlyhaní nech je vidno prečo
snimka(){ sleep "${2:-3}"; adb exec-out screencap -p > "$S/$1.png"; }
widget(){ adb shell am start -S -W -n $P/.Skuska --ei s "$1" --ei v "$2"; caka "Nasledujúci deň"; }
cat > bod.py <<'PY'
import re,sys
m=re.search(r'<node[^>]*(?:content-desc|text)="'+re.escape(sys.argv[1])+r'[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',open("ui.xml",encoding="utf8").read())
if not m: sys.exit(1)
a=list(map(int,m.groups()));print((a[0]+a[2])//2,(a[1]+a[3])//2)
PY
caka(){ bez=1 ukaz "$1"; } # len počká, kým je prvok na obrazovke
ukaz(){ # ťukne na prvok podľa popisu (v skutočnom widgete), počká naň najviac 10 pokusov
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1 || true
    if B=$(python3 bod.py "$1"); then [ -n "${bez:-}" ] || adb shell input tap $B; return 0; fi; sleep 3
  done; echo "nenašiel som: $1"; return 1; }
widget 340 590; snimka widget-velky 5
ukaz "Nasledujúci deň"; sleep 1; ukaz "Nasledujúci deň"; sleep 1; ukaz "Nasledujúci deň"; sleep 1; ukaz "Nasledujúci deň"; snimka widget-plus4
ukaz "Rímskokatolícky program"; snimka widget-rk
ukaz "Farnosť Trenčín-Juh"; snimka widget-juh
ukaz "Sviatky, "; snimka widget-sviatky
ukaz "Kalendár, "; snimka widget-kalendar
ukaz "Nasledujúci mesiac"; snimka widget-dalsi-mesiac
ukaz "15. "; caka "$(python3 -c 'import datetime as d; n=(d.date.today().replace(day=1)+d.timedelta(32)).replace(day=15); print(["pondelok","utorok","streda","štvrtok","piatok","sobota","nedeľa"][n.weekday()], f"{n.day}. {n.month}.")')"; snimka widget-den-z-kalendara # ťuknutie na deň ho musí zvoliť
ukaz "Predchádzajúci mesiac"; caka "dnes"; snimka widget-tento-mesiac
ukaz "Nasledujúci deň"; caka "Späť na dnes"
ukaz "Späť na dnes"; snimka widget-rk-dnes
adb shell cmd uimode night yes || true; widget 340 330; ukaz "Rímskokatolícky program"; ukaz "Kalendár, "; snimka widget-stredny-tmavy; widget 340 165; ukaz "Rímskokatolícky program"; caka "Rímskokatolícky program, Drietoma"; ukaz "Rímskokatolícky program"; caka "Rímskokatolícky program, Trenčín-Juh"; snimka widget-nizky; widget 200 74; snimka widget-maly
adb shell cmd uimode night no || true; widget 180 400; ukaz "Rímskokatolícky program"; ukaz "Kalendár, "; snimka widget-uzky
adb shell settings put system font_scale 1.3; widget 300 420; snimka widget-velke-pismo; adb shell settings put system font_scale 1.0
adb shell am start -S -W -n $P/.Appka; snimka appka 12
adb logcat -d -s Bohosluzby AndroidRuntime AppWidgetHostView RemoteViews > $S/log.txt
if grep -q "FATAL EXCEPTION" $S/log.txt; then exit 1; fi
