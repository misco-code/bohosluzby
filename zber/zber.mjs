// Stiahne program GK (obrázky → gk_ocr.py), program RK (Drietoma, Trenčín-Juh) a svätcov (KBS) a zapíše docs/data/*.json. Bez AI.
// Každý zdroj je samostatný: keď jeden zlyhá, jeho staré údaje ostanú a skript skončí s chybou 1.
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dnes, prvyDen, mesiacKluc } from "../docs/liturgia.js";
import { drietoma, trencinJuh, zlucTyzden, kbsMesiac, overGk, gkPrispevky, zlucGk } from "./parsery.mjs";

const DATA = fileURLToPath(new URL("../docs/data/", import.meta.url));
const RK = "https://drietoma.fara.sk/Oznamy.htm", RK_JUH = "https://trencin.juh.nrb.sk/bohosluzby", KBS = "https://lc.kbs.sk/", MESIACOV = 13,
  GK = "https://www.grkattn.sk/wp-json/wp/v2/posts?per_page=10&_fields=date,link,title,content";

const bajty = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return [Buffer.from(await r.arrayBuffer()), r];
};
const stiahni = async url => {
  const [b, r] = await bajty(url);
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
  async rkJuh() {
    const nove = trencinJuh(await stiahni(RK_JUH), n);
    if (!nove.length) throw new Error("Trenčín-Juh: v rozpise niet omší (zmenila sa šablóna?)");
    const rows = zlucTyzden((await nacitaj("rk-juh.json"))?.rows, nove, n);
    await uloz("rk-juh.json", { at: teraz, url: RK_JUH, rows });
    return nove.length + " bohoslužieb";
  },
  async svati() {
    const stare = await nacitaj("svati.json");
    if (Date.now() - Date.parse(stare?.at) < 6 * 86400000 && !process.argv.includes("--vsetko")) return "čerstvé, netreba"; // stačí raz za týždeň
    const von = { at: teraz, GK: {}, RK: {} }, chyby = [];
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
  async gk() {
    const stare = overGk(await nacitaj("gk.json")), posty = gkPrispevky(JSON.parse(await stiahni(GK))).slice(0, 2);
    if (!posty.length) throw new Error("GK: nenašiel som príspevok s programom (zmenili sa názvy?)");
    if (!posty[0].obrazky.length) throw new Error("GK: najnovší príspevok nemá obrázok programu: " + posty[0].url);
    const chyby = [], kam = await mkdtemp(join(tmpdir(), "gk-")); let nove = 0;
    for (const p of [...posty].reverse()) for (const o of p.obrazky) {
      if (stare.obrazky.includes(o)) continue;
      try {
        const f = join(kam, `${nove}-${chyby.length}.jpg`); await writeFile(f, (await bajty(o))[0]);
        const { stdout } = await promisify(execFile)("python3", [fileURLToPath(new URL("gk_ocr.py", import.meta.url)), p.datum, f]);
        stare.rows = zlucGk(stare.rows, JSON.parse(stdout), n); stare.obrazky = [o, ...stare.obrazky]; nove++;
      } catch (e) { chyby.push(`${o}: ${String(e.stderr || e.message).trim()}`); }
    }
    if (nove) await uloz("gk.json", overGk({ ...stare, at: teraz, url: posty[0].url }));
    if (chyby.length) throw new Error("GK: " + chyby.join("; "));
    return nove ? `${nove} nové obrázky` : "nič nové";
  },
};
for (const [meno, uloha] of Object.entries(ulohy)) {
  try { console.log("OK   ", meno, await uloha()); }
  catch (e) { console.error("CHYBA", meno, e.message, e.cause?.code ?? ""); process.exitCode = 1; }
}
