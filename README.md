# Kalendár – sviatky a bohoslužby (GK Trenčín, RK Drietoma)

Samostatná malá webová appka pre rodinu. Beží na Androide aj iPhone z jednej adresy, dá sa pridať na plochu a funguje offline.
Modul `docs/liturgia.js` počíta sviatky, obdobia a farby bez siete.

```
docs/            appka (čisté HTML/CSS/JS, bez buildu) – presne tento priečinok sa zverejní
docs/data/       gk.json (program GK), rk.json (program RK), svati.json (svätec dňa z KBS)
zber/           zberač dát a postup pre program GK (GK-ULOHA.md)
testy/          npm test
nastroje/       ikony, zloženie appky do jedného HTML
```

## Dáta
Telefón nikdy nečíta weby farností (prehliadač to nedovolí). Číta len `docs/data/*.json` z vlastnej adresy.

| Čo | Ako | Potrebuje Clauda? |
|---|---|---|
| RK program, svätci KBS | `npm run zber` | nie |
| GK program (iba obrázky) | `zber/GK-ULOHA.md` | áno, ale len keď vyjde nový príspevok |

Keď zdroj zlyhá, ostávajú staré dáta. Appka ukazuje, kedy bol program načítaný, a na starý upozorní.
Mená ani úmysly sa neukladajú. KBS zverejňuje GK svätcov len na pár mesiacov dopredu (21. 12. 2026: po január 2027).

## Spustenie
`npm start` → http://localhost:8080 · `npm test` · `npm run zber` (Node 22+, bez závislostí)

## Otvorené
- Kto týždenne spustí zber a prečíta obrázky GK.
- Widgety: Android (APK) a iPhone (Scriptable) nad tými istými `data/*.json`.

## Farby GK
Pôsty (Filipovka, Veľký pôst, Veľký týždeň, Petrov pôst) sú bordové, čierna sa nepoužíva (rozhodnuté 21. 12. 2026). Všetko je vo funkcii `farbaGK` v `docs/liturgia.js`.
