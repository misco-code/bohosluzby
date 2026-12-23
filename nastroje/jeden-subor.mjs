// Zloží celú appku aj s dátami do jedného HTML (ukážka bez servera). Použitie: node nastroje/jeden-subor.mjs vystup.html
import { readFile, writeFile } from "node:fs/promises";
const web = m => new URL("../docs/" + m, import.meta.url), txt = m => readFile(web(m), "utf8");
let css = await txt("styl.css");
for (const [cele, subor] of [...css.matchAll(/url\((pisma\/[^)]+)\)/g)].map(m => [m[0], m[1]])) css = css.replace(cele, `url(data:font/woff2;base64,${(await readFile(web(subor))).toString("base64")})`);
const data = Object.fromEntries(await Promise.all(["gk", "rk", "rk-juh", "svati"].map(async m => [m, JSON.parse(await txt(`data/${m}.json`))])));
const js = (await txt("liturgia.js")).replace(/^export /gm, "") + (await txt("app.js")).replace(/^import .*$/m, "");
const html = (await txt("index.html"))
  .replace(/<link rel="(manifest|icon|apple-touch-icon)".*\n/g, "").replace(",viewport-fit=cover", "")
  .replace(/(<title>.*<\/title>)/, `$1\n<meta name="claude:search" content="Liturgický kalendár a program bohoslužieb pre gréckokatolícku farnosť Trenčín a rímskokatolícke farnosti Drietoma a Trenčín-Juh: deň so svätcom a časmi, mesačný kalendár, sviatky. Farba stránky sa mení podľa liturgickej farby dňa.">`)
  .replace('<link rel="stylesheet" href="styl.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="app.js"></script>', () => `<script>globalThis.VLOZENE_DATA=${JSON.stringify(data).replace(/</g, "\\u003c")}</script>\n<script type="module">${js}</script>`);
await writeFile(process.argv[2] ?? "kalendar.html", html);
