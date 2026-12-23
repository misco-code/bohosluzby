import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { zIso } from "../docs/liturgia.js";
import { drietoma, trencinJuh, zlucTyzden, kbsMesiac, overGk, gkPrispevky, zlucGk, svatecDna } from "../zber/parsery.mjs";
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
test("GK príspevky: iba s rozsahom dátumov, obrázky v plnej veľkosti", () => {
  const u = "https://www.grkattn.sk/wp-content/uploads/2026/11/2026-11-30_12-06_bohosluzobny-program", c = { rendered: `<img src="${u}-1201x1536.jpg" srcset="${u}-1602x2048.jpg 1602w, ${u}.jpg 2002w">` };
  const p = gkPrispevky([{ date: "2026-11-30T11:00:00", link: "a", title: { rendered: "Víkendovka 15+" }, content: c }, { date: "2026-11-30T11:37:16", link: "b", title: { rendered: "30.11. &#8211; 06.12.2026" }, content: c }]);
  assert.deepEqual(p, [{ url: "b", datum: "2026-11-30", obrazky: [u + ".jpg"] }]);
  for (const t of ["21.12.2026 – 03.01.2027", "14. – 20.12.2026", "29.6. &#8211; 5.7.2026 &#8211; ODPUST"]) assert.equal(gkPrispevky([{ title: { rendered: t } }]).length, 1, t);
});
test("GK: nový týždeň nevymaže zvyšok tohto týždňa", () => {
  const r = (date, time = "8:00") => ({ date, time, what: "x" });
  assert.deepEqual(zlucGk([r("2026-12-10"), r("2026-12-20"), r("2026-12-22")], [r("2026-12-21"), r("2026-12-23")], zIso("2026-12-20")).map(x => x.date), ["2026-12-20", "2026-12-21", "2026-12-23"]);
});
test("KBS: redakčné značky sa nezobrazia", () => {
  assert.deepEqual(svatecDna("RK", "Popolcová streda (Pôst a_zdržovanie sa mäsitého pokrmu.)").s, ["Popolcová streda"]);
  assert.deepEqual(svatecDna("RK", "Veľkonočná nedeľa (slávnosť s_oktávou) [?!]").s, ["Veľkonočná nedeľa"]);
});

// Trenčín-Juh: šablóna faracms skrátená podľa trencin.juh.nrb.sk/bohosluzby (23. 12. 2026), úmysly vymyslené.
const juhDen = (tyz, datum, omse, pozn = "") => `<div class="mass_dayitem">
    <h3><b>${tyz}</b> <span>${datum}</span> <small><i class="liturgia_color" style="background-color: purple"></i>x</small></h3>
    <div id="day0" class="tabcontent"><ul>${omse.map(([cas, co]) => `<li class="mass"><span class="time">${cas}</span><span><b>
      ${co}</b> <span class="umysel">(úmysel: + Ján Skúšobný)</span>${pozn ? `<small>${pozn}</small>` : ""}</span></li>`).join("")}</ul></div></div>`;
const JUH = `<section class="mass"><h1>Rozpis omší</h1><h2>21. 12. 2026 - 27. 12. 2026</h2>
  ${juhDen("Pondelok", "21. 12. 2026", [["18:30", "Sv. omša, Trenčín Juh"]], "17.00 hod. Modlitby matiek")}
  ${juhDen("Štvrtok", "24. 12. 2026", [["16:00", "Sv. omša, Trenčín Juh"], ["23:59", "Sv. omša, Trenčín Juh"]])}
  ${juhDen("Piatok", "25. 12. 2026", [["07:00", "Sv. omša, Trenčín Juh"], ["10:30", "Sv. omša, Zlatovce"], ["bez času", "Sv. omša"]])}
  ${juhDen("Nedeľa", "31. 2. 2026", [["9:00", "Sv. omša, Trenčín Juh"]])}</section>`;
test("Trenčín-Juh: dni, časy, miesta", () => {
  const r = trencinJuh(JUH);
  assert.deepEqual(r.map(x => [x.date, x.time, x.where]), [["2026-12-21", "18:30", "Trenčín Juh"], ["2026-12-24", "16:00", "Trenčín Juh"], ["2026-12-24", "23:59", "Trenčín Juh"], ["2026-12-25", "7:00", "Trenčín Juh"], ["2026-12-25", "10:30", "Zlatovce"]]);
  assert.equal(r[0].what, "sv. omša");
});
test("Trenčín-Juh: úmysly ani poznámky sa nikdy nedostanú do výstupu", () => {
  const r = trencinJuh(JUH), t = JSON.stringify(r);
  assert.ok(!/Skúšobn|úmysel|matiek/.test(t)); assert.deepEqual(Object.keys(r[0]), ["date", "time", "what", "where"]);
  assert.deepEqual(trencinJuh("<html>iná šablóna</html>"), []);
});
test("Trenčín-Juh: nový týždeň nezmaže posledné dni starého", () => {
  const stare = [{ date: "2026-12-10", time: "8:00" }, { date: "2026-12-20", time: "8:00" }, { date: "2026-12-21", time: "6:30" }];
  const nove = [{ date: "2026-12-21", time: "18:30" }, { date: "2026-12-22", time: "6:30" }];
  assert.deepEqual(zlucTyzden(stare, nove, zIso("2026-12-21")).map(x => x.date + " " + x.time), ["2026-12-20 8:00", "2026-12-21 18:30", "2026-12-22 6:30"]);
  assert.equal(zlucTyzden(null, nove, D).length, 2);
});
test("Trenčín-Juh: meno v <b> ani tučný úmysel neprejdú, ďalšia CSS trieda dňa, duplicity, preklep v roku", () => {
  const html = `<div class="mass_dayitem active"><h3><b>Pondelok</b> <span>28. 12. 2026</span></h3><ul>
    <li class="mass"><span class="time">7:00</span><b>Pohrebná sv. omša, Trenčín Juh, + Ján Novák</b></li>
    <li class="mass"><span class="time">18:30</span><span class="umysel">za <b>+ Jána</b></span></li>
    <li class="mass"><span class="time">18:30</span><span class="umysel">za <b>+ Jána</b></span></li>
    <li class="mass"><span class="time">19:00</span><b>+ Mária Nováková, za zdravie</b></li></ul></div>
    <div class="mass_dayitem"><h3><span>29. 12. 2025</span></h3><ul><li class="mass"><span class="time">8:00</span><b>Sv. omša</b></li></ul></div>`;
  const r = trencinJuh(html, zIso("2026-12-23")), t = JSON.stringify(r);
  assert.doesNotMatch(t, /Ján|Mári|Nov[aá]k|\+/);
  assert.deepEqual(r.map(x => [x.date, x.time, x.what, x.where].join(" ")), ["2026-12-28 7:00 Pohrebná sv. omša Trenčín Juh", "2026-12-28 18:30 sv. omša Trenčín Juh", "2026-12-28 19:00 sv. omša Trenčín Juh"]);
});
