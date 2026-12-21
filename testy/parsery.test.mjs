import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { zIso } from "../docs/liturgia.js";
import { drietoma, kbsMesiac, overGk, gkPrispevok, svatecDna } from "../zber/parsery.mjs";
// Vzorky sú z balíka widgetu (skrátené); skutočný web overuje až beh zberača.
const v = JSON.parse(await readFile(new URL("vzorky/replies.json", import.meta.url))), D = zIso("2026-12-21");

test("Drietoma: časy, miesta, viac omší v dni", () => {
  const r = drietoma(v["https://drietoma.fara.sk/Oznamy.htm"], D);
  assert.equal(r.length, 14);
  assert.deepEqual(r.filter(x => x.date === "2026-12-24").map(x => [x.time, x.where]), [["16:00", "Kostolná-Záriečie"], ["22:00", "Drietoma"]]);
  assert.deepEqual(r.filter(x => x.date === "2026-12-20").map(x => x.time), ["7:30", "9:00", "10:30"]);
});
test("Drietoma: úmysly sa nikdy nedostanú do výstupu", () => {
  const html = v["https://drietoma.fara.sk/Oznamy.htm"].replace("za rodiny farnosti", "za + Jána Skúšobného");
  const r = drietoma(html, D); assert.ok(!JSON.stringify(r).includes("Skúšobn")); assert.deepEqual(Object.keys(r[0]), ["date", "time", "what", "where"]);
});
test("Drietoma: prelom roka", () => { const h = "<table><tr><td>PIA 1.1.</td><td>x</td><td>9:00 DRIET</td></tr></table>"; assert.equal(drietoma(h, D)[0].date, "2027-01-01"); });
test("KBS GK aj RK", () => {
  const g = kbsMesiac("GK", v["https://lc.kbs.sk/?mesiac=2027-01&format=rcal&obrad=GR"]), r = kbsMesiac("RK", v["https://lc.kbs.sk/?mesiac=2027-01&format=rcal"]);
  assert.equal(g[1].p, 1); assert.match(g[1].s[0], /^Obrezanie podľa tela nášho Pána, Boha a Spasiteľa Ježiša Krista$/);
  assert.deepEqual(g[2].s, ["Predsviatok Osvietenia", "Náš svätý otec Silvester, rímsky pápež"]);
  const d = kbsMesiac("GK", v["https://lc.kbs.sk/?mesiac=2026-12&format=rcal&obrad=GR"]);
  assert.deepEqual(d[15].s, ["Svätý hieromučeník Eleuterios", "Náš prepodobný otec Pavol z Latry", "Náš otec svätý Štefan Vyznávač, sugdejský arcibiskup"]); // „alebo alebo ALEBO:“
  assert.deepEqual(r[1], { s: ["Slávnosť Panny Márie Bohorodičky"], p: 1 });
  assert.deepEqual(r[2], { s: ["Svätých Bazila Veľkého a Gregora Naziánzskeho, biskupov a učiteľov Cirkvi"] });
});
test("gk.json: zlé riadky vypadnú, cudzí odkaz tiež", () => {
  const d = overGk({ at: "2026-12-21T11:00:00Z", url: "https://zly.example/", rows: [{ date: "2026-12-25", time: "10:30", what: "a" }, { date: "2026-12-25", time: "08:00", what: "" }, { date: "2026-13-01", time: "8:00" }, { date: "2026-12-26", time: "25:00" }, null] });
  assert.equal(d.url, "https://www.grkattn.sk/"); assert.deepEqual(d.rows, [{ date: "2026-12-25", time: "8:00", what: "sv. liturgia" }, { date: "2026-12-25", time: "10:30", what: "a" }]);
  assert.throws(() => overGk({ rows: [] })); assert.throws(() => overGk(null));
});
test("Drietoma: viac časov a miest v jednej bunke (tvar zo skutočnej stránky 12/2026)", () => {
  const h = "<table><tr><td><p>PIA</p><p>25.12.</p></td><td>NARODENIE PÁNA</td><td><p>07:30</p><p>09:00</p><p>10:30</p></td><td><p>DRIET</p><p>K – Z</p><p>DRIET</p></td><td>úmysel</td></tr></table>";
  assert.deepEqual(drietoma(h, D).map(x => [x.time, x.where]), [["7:30", "Drietoma"], ["9:00", "Kostolná-Záriečie"], ["10:30", "Drietoma"]]);
});
test("GK príspevok: prvý s obrázkom programu, bez duplicít", () => {
  const u = "https://www.grkattn.sk/wp-content/uploads/2026/12/2026-12-21_27_bohosluzobny-program-1-1086x1536.jpg";
  const p = [{ link: "a", content: { rendered: "<p>oznam</p>" } }, { link: "b", content: { rendered: `<img src="${u}" srcset="${u} 1086w, https://www.grkattn.sk/x-300x300.jpg 300w">` } }];
  assert.deepEqual(gkPrispevok(p), { url: "b", obrazky: [u] }); assert.equal(gkPrispevok([]), null);
});
test("KBS: redakčné značky sa nezobrazia", () => {
  assert.deepEqual(svatecDna("RK", "Popolcová streda (Pôst a_zdržovanie sa mäsitého pokrmu.)").s, ["Popolcová streda"]);
  assert.deepEqual(svatecDna("RK", "Veľkonočná nedeľa (slávnosť s_oktávou) [?!]").s, ["Veľkonočná nedeľa"]);
});
