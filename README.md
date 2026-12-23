# Kalendár – sviatky a bohoslužby (GK Trenčín, RK Drietoma a Trenčín-Juh)

Samostatná malá webová appka pre rodinu. Beží na Androide aj iPhone z jednej adresy, dá sa pridať na plochu a funguje offline.
Modul `docs/liturgia.js` počíta sviatky, obdobia a farby bez siete.

```
docs/            appka (čisté HTML/CSS/JS, bez buildu) – presne tento priečinok sa zverejní
docs/data/       gk.json (program GK), rk.json (RK Drietoma), rk-juh.json (RK Trenčín-Juh), svati.json (svätec dňa z KBS)
docs/iphone/     widget pre iPhone (Scriptable): zavádzač + kód, ktorý si zavádzač sťahuje sám
docs/navod.html  návod pre rodinu
android/         Android appka so skutočným widgetom (pozri android/README.md)
zber/            zberač dát
testy/          npm test
nastroje/       ikony, zloženie appky do jedného HTML
```

## Dáta
Telefón nikdy nečíta weby farností (prehliadač to nedovolí). Číta len `docs/data/*.json` z vlastnej adresy.

| Čo | Ako |
|---|---|
| GK program (iba obrázky) | `zber/gk_ocr.py` – rozreže tabuľku podľa čiar a prečíta ju Tesseractom, bez AI |
| RK program (Drietoma: tabuľka z Wordu, Trenčín-Juh: týždenný rozpis faracms), svätci KBS | `zber/parsery.mjs` |

Všetko spúšťa `npm run zber`. Na GitHube to robí 3× denne `.github/workflows/aktualizacia.yml`, ktorý appku aj zverejní.
Čítačka GK radšej nezapíše nič, než by zapísala chybu. Vtedy sa založí Issue a program treba do `docs/data/gk.json` doplniť ručne.

Keď zdroj zlyhá, ostávajú staré dáta. Appka ukazuje, kedy bol program načítaný, a na starý upozorní.
Mená ani úmysly sa neukladajú. KBS zverejňuje GK svätcov len na pár mesiacov dopredu (21. 12. 2026: po január 2027).

## Widgety
Oba čítajú `docs/data/widget.json` (hotové dni od začiatku mesiaca na 400 dní dopredu, zoznam sviatkov a farby) z `raw.githubusercontent.com`, lebo stránka je za prihlásením a widget sa prihlásiť nevie. Súbor zloží `zber/widget-json.mjs` pri každom zbere a commitne sa s ostatnými údajmi. Widgety nič nepočítajú, len kreslia.

## Spustenie
`npm start` → http://localhost:8080 · `npm test` · `npm run zber` (Node 22+; pre GK aj `tesseract-ocr`, `tesseract-ocr-slk`, `python3-pil`, `python3-numpy`)

## Otvorené
- Widget pre iPhone je odskúšaný len s náhradou Scriptable API, nie na skutočnom telefóne.
- Nastavenie „naša cirkev používa čiernu“: farba aj výpočet sú pripravené (`liturgia("GK", den, { cierna: true })`), chýba prepínač.

## Farby GK
Pôsty (Filipovka, Veľký pôst, Veľký týždeň, Petrov pôst) sú bordové. Čierna sa u nás nepoužíva, preto je predvolene vypnutá. Všetko je vo funkcii `farbaGK` v `docs/liturgia.js`.
