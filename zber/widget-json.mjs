// Zloží docs/data/widget.json: hotové dni (farba, sviatok, svätec, bohoslužby) pre widgety Android a iPhone.
// Widgety tak nič nepočítajú, iba kreslia. Súbor je v repe: widgety ho čítajú z raw.githubusercontent.com (stránka je za prihlásením).
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dnes, casti, doIso, zIso, mesiacKluc, prvyDen, liturgia, sviatok, poznamka, sviatkyOd, SLOVA } from "../docs/liturgia.js";

const DOPREDU = 400, KDE = fileURLToPath(new URL("../docs/", import.meta.url));
export const oDni = n => (n === 1 ? "zajtra" : `o ${n} ${n < 5 ? "dni" : "dní"}`);

/** Farby z docs/styl.css (jediný zdroj): { fialova: { l: [plocha, karta, pismo, jemne, znacka, naZnacke], d: […] } } */
export const farbyZCss = css => {
  const KLUCE = ["plocha", "karta", "pismo", "jemne", "znacka", "na-znacke"], cele = h => (h.length === 4 ? "#" + [...h.slice(1)].map(x => x + x).join("") : h).toUpperCase();
  const vars = t => Object.fromEntries([...t.matchAll(/--([a-z-]+):(#[0-9a-f]{3,6})\b/gi)].map(m => [m[1], cele(m[2])]));
  const zaklad = vars(css.match(/:root\{[^}]*\}/)[0]), i = css.indexOf("@media(prefers-color-scheme:dark)");
  const pravidla = t => Object.fromEntries([...t.matchAll(/\[data-farba=(\w+)\]\{([^}]*)\}/g)].map(m => [m[1], vars(m[2])]));
  const l = pravidla(css.slice(0, i)), d = pravidla(css.slice(i));
  return Object.fromEntries(Object.keys(SLOVA).map(f => { const a = { ...zaklad, ...l[f] }, b = { ...a, ...d[f] }; return [f, { l: KLUCE.map(k => a[k]), d: KLUCE.map(k => b[k]) }]; }));
};

/** Dni od `od` (vrátane) po `po`; widget má kalendár ako appka, preto celý bežný mesiac a 400 dní dopredu. */
export const zlozWidget = ({ gk, rk, rkj, svati, css, od, po = od + 89, teraz }) => {
  const obrad = (o, nazov, domov, zdroj) => {
    const rows = (zdroj?.rows ?? []).map(r => ({ ...r, n: zIso(r.date) })), prvy = rows[0]?.n ?? Infinity, posledny = rows.at(-1)?.n ?? -1, dni = {};
    for (let n = od; n <= po; n++) {
      const l = liturgia(o, n), sv = sviatok(n, o), dalsi = sv ? null : sviatkyOd(n + 1, o)[0], k = svati?.[o]?.[mesiacKluc(n)]?.[casti(n).d];
      const p = rows.filter(r => r.n === n).map(r => [r.time, r.what, r.where ?? domov]);
      dni[doIso(n)] = { f: l.farba, o: `${l.obdobie} · ${SLOVA[l.farba]}`, s: sv ?? `${dalsi[1]} ${oDni(dalsi[0] - n)}`, ...(sv || k?.p ? { h: 1 } : {}), sv: [poznamka(n, o), ...(k?.s ?? [])].filter(Boolean).join(" · "), p,
        ...(p.length ? {} : { x: n > posledny ? "Program ešte nie je zverejnený" : n < prvy ? "Program na tento deň už nemáme" : "Bez bohoslužby" }) };
    }
    return { nazov, at: zdroj?.at ?? null, sviatky: sviatkyOd(od, o, po - od).map(([n, ...s]) => [doIso(n), ...s]), dni };
  };
  return { v: 1, vytvorene: teraz, farby: farbyZCss(css), GK: obrad("GK", "GK Trenčín", "Trenčín", gk), RK: obrad("RK", "RK Drietoma", "Drietoma", rk), RKJ: obrad("RK", "RK Trenčín-Juh", "Trenčín Juh", rkj) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const j = async m => JSON.parse(await readFile(`${KDE}data/${m}.json`, "utf8"));
  const n = dnes(), w = zlozWidget({ gk: await j("gk"), rk: await j("rk"), rkj: await j("rk-juh").catch(() => null), svati: await j("svati"), css: await readFile(KDE + "styl.css", "utf8"), od: prvyDen(n), po: n + DOPREDU, teraz: new Date().toISOString().replace(/\.\d+Z$/, "Z") });
  await writeFile(KDE + "data/widget.json", JSON.stringify(w)); console.log("widget.json:", JSON.stringify(w).length, "B");
}
