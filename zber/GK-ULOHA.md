# Program GK Trenčín z obrázkov (raz týždenne)

Farnosť zverejňuje program iba ako obrázok tabuľky, preto ho musí niekto „prečítať“.

1. `node zber/gk-obrazky.mjs <dočasný priečinok>`. Ak vypíše `NIC-NOVE`, skonči: nič sa nemení a nič sa neplatí.
2. Prečítaj každý stiahnutý obrázok a prepíš `docs/data/gk.json`:
   - `at` = teraz (ISO, UTC), `url` a `obrazky` presne z výpisu kroku 1,
   - `rows` = každá bohoslužba a podujatie s časom, `date` RRRR-MM-DD, `time` H:MM, `what` krátko malými písmenami (najviac 60 znakov),
   - čas bez popisu je „sv. liturgia“, s poznámkou (csl.) „sv. liturgia (csl.)“; pri rozsahu len začiatok a koniec do `what`,
   - ak sa koná mimo Trenčína, pridaj miesto do `what`,
   - **nikdy neuvádzaj mená ani úmysly** (stredný stĺpec tabuľky).
3. `node zber/zber.mjs` obnoví RK a svätcov a skontroluje aj `gk.json`. `npm test` musí prejsť.
4. Ak sa obrázok nedá spoľahlivo prečítať, `gk.json` nemeň a napíš to.
