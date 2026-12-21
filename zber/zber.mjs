// Stiahne RK program (Drietoma) a svätcov (KBS) a zapíše docs/data/*.json.
// Každý zdroj je samostatný: keď jeden zlyhá, jeho starý súbor ostane a skript skončí s chybou 1.
// Program GK (iba obrázky) sem nepatrí – gk.json len skontroluje. Pozri README.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dnes, prvyDen, mesiacKluc } from "../docs/liturgia.js";
import { drietoma, kbsMesiac, overGk } from "./parsery.mjs";

const DATA = fileURLToPath(new URL("../docs/data/", import.meta.url));
const RK = "https://drietoma.fara.sk/Oznamy.htm", KBS = "https://lc.kbs.sk/", MESIACOV = 13;

const stiahni = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  const kod = (r.headers.get("content-type") ?? "").match(/charset=([\w-]+)/i)?.[1] ?? b.subarray(0, 2048).toString("latin1").match(/charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
  return new TextDecoder(kod).decode(b);
};
const nacitaj = async meno => { try { return JSON.parse(await readFile(DATA + meno, "utf8")); } catch { return null; } };
const uloz = (meno, d) => writeFile(DATA + meno, JSON.stringify(d, null, 1) + "\n");

const n = dnes(), teraz = new Date().toISOString().replace(/\.\d+Z$/, "Z");
const ulohy = {
  async rk() {
    const rows = drietoma(await stiahni(RK), n);
    if (!rows.length) throw new Error("Drietoma: v tabuľke niet časov (zmenila sa šablóna?)");
    await uloz("rk.json", { at: teraz, url: RK, rows });
    return rows.length + " bohoslužieb";
  },
  async svati() {
    const stare = await nacitaj("svati.json"), von = { at: teraz, GK: {}, RK: {} }, chyby = [];
    await Promise.all(["GK", "RK"].map(async obrad => {
      for (let i = 0; i < MESIACOV; i++) {
        const m = mesiacKluc(prvyDen(n, i));
        try {
          const dni = kbsMesiac(obrad, await stiahni(`${KBS}?mesiac=${m}&format=rcal${obrad === "GK" ? "&obrad=GR" : ""}`)), pocet = Object.keys(dni).length;
          // KBS zverejňuje GK kalendár postupne: prázdny budúci mesiac nie je chyba, ďalšie už netreba skúšať.
          if (!pocet && i > 0) { if (stare?.[obrad]?.[m]) von[obrad][m] = stare[obrad][m]; break; }
          if (pocet < 28) throw new Error(`${obrad} ${m}: iba ${pocet} dní`);
          von[obrad][m] = dni;
        } catch (e) { chyby.push(e.message); if (stare?.[obrad]?.[m]) von[obrad][m] = stare[obrad][m]; }
      }
    }));
    if (Object.keys(von.GK).length || Object.keys(von.RK).length) await uloz("svati.json", von);
    if (chyby.length) throw new Error("KBS: " + chyby.join("; "));
    return `GK ${Object.keys(von.GK).length}, RK ${Object.keys(von.RK).length} mesiacov`;
  },
  async gk() { const d = overGk(await nacitaj("gk.json")); await uloz("gk.json", d); return d.rows.length + " bohoslužieb (kontrola)"; },
};
for (const [meno, uloha] of Object.entries(ulohy)) {
  try { console.log("OK   ", meno, await uloha()); }
  catch (e) { console.error("CHYBA", meno, e.message, e.cause?.code ?? ""); process.exitCode = 1; }
}
