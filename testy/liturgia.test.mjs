import test from "node:test";
import assert from "node:assert/strict";
import { velkaNoc, doIso, zIso, liturgia, sviatok, poznamka, sviatkyOd } from "../docs/liturgia.js";
const f = (o, iso) => liturgia(o, zIso(iso)).farba, ob = (o, iso) => liturgia(o, zIso(iso)).obdobie;

test("Veľká noc 2024 – 2030", () => assert.deepEqual([2024, 2025, 2026, 2027, 2028, 2029, 2030].map(r => doIso(velkaNoc(r))),
  ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16", "2029-04-01", "2030-04-21"]));
test("GK farby (pôsty bordové, bez čiernej)", () => {
  for (const [iso, farba] of [["2026-12-21", "bordova"], ["2026-12-20", "zlata"], ["2026-12-25", "biela"], ["2027-01-06", "biela"], ["2026-12-08", "modra"], ["2027-03-21", "zelena"], ["2027-03-25", "cervena"],
    ["2027-03-26", "bordova"], ["2027-03-27", "bordova"], ["2027-02-10", "bordova"], ["2027-02-14", "zlata"], ["2027-03-30", "biela"], ["2027-09-14", "cervena"], ["2027-06-01", "bordova"], ["2027-10-13", "zlata"]]) assert.equal(f("GK", iso), farba, iso);
  assert.equal(ob("GK", "2026-12-21"), "Filipovka");
});
test("GK nikdy nemá čiernu ani fialovú", () => { for (let n = zIso("2026-01-01"); n < zIso("2031-01-01"); n++) assert.ok(!["cierna", "fialova"].includes(liturgia("GK", n).farba), doIso(n)); });
test("GK čierna len na výslovnú voľbu", () => { assert.equal(liturgia("GK", zIso("2027-03-26"), { cierna: true }).farba, "cierna"); assert.equal(liturgia("GK", zIso("2027-03-25"), { cierna: true }).farba, "cervena"); });
test("RK farby", () => {
  for (const [iso, farba] of [["2026-12-21", "fialova"], ["2026-12-13", "ruzova"], ["2026-12-25", "biela"], ["2026-12-26", "cervena"], ["2027-03-07", "ruzova"], ["2027-03-26", "cervena"], ["2027-05-16", "cervena"], ["2027-07-13", "zelena"], ["2027-11-02", "fialova"]])
    assert.equal(f("RK", iso), farba, iso);
});
test("preložené RK sviatky", () => {
  assert.equal(sviatok(zIso("2027-04-05"), "RK"), "Zvestovanie Pána"); // 25. 3. 2027 je Zelený štvrtok
  assert.equal(sviatok(zIso("2026-12-27"), "RK"), "Svätá rodina");
});
test("neplatný dátum neprejde", () => { assert.ok(Number.isNaN(zIso("2026-02-30"))); assert.ok(Number.isNaN(zIso("x"))); });
test("sviatky idú dopredu a cez prelom roka", () => { const s = sviatkyOd(zIso("2026-12-21"), "GK"); assert.equal(s[0][1], "Narodenie Pána"); assert.equal(s[1][1], "Obrezanie Pána"); });
test("RK: jeden sviatok na deň, druhý sa prekladá alebo vypadne", () => {
  const s = iso => sviatok(zIso(iso), "RK"), p = iso => poznamka(zIso(iso), "RK");
  assert.equal(s("2027-12-26"), "Svätá rodina"); assert.equal(p("2027-12-26"), "má prednosť, Sv. Štefan sa tento rok neslávi"); assert.equal(f("RK", "2027-12-26"), "biela");
  assert.equal(s("2026-12-26"), "Sv. Štefan"); assert.equal(p("2026-12-26"), null);
  assert.equal(p("2027-03-25"), "má prednosť, Zvestovanie Pána sa slávi 5. 4."); assert.equal(p("2027-04-05"), "preložené z 25. 3.");
  assert.equal(s("2033-06-24"), "Najsvätejšie Srdce Ježišovo"); assert.equal(s("2033-06-23"), "Narodenie sv. Jána Krstiteľa"); assert.equal(p("2033-06-23"), "preložené z 24. 6.");
  assert.equal(s("2030-09-08"), null); assert.match(p("2030-09-08"), /^nedeľa má prednosť/); assert.equal(s("2031-09-08"), "Narodenie Panny Márie");
  assert.equal(p("2028-03-19"), "Sv. Jozef sa slávi 20. 3."); assert.equal(p("2028-03-20"), "preložené z 19. 3."); // pôstna nedeľa nie je v zozname sviatkov
  assert.equal(f("RK", "2057-06-29"), "biela"); assert.equal(f("RK", "2057-06-28"), "cervena");
});
test("GK: sviatky sa neprekladajú, spájajú sa", () => {
  assert.equal(sviatok(zIso("2029-03-25"), "GK"), "Kvetná nedeľa a Zvestovanie presvätej Bohorodičke");
  assert.equal(sviatok(zIso("2027-03-25"), "GK"), "Veľký štvrtok a Zvestovanie presvätej Bohorodičke");
  assert.equal(sviatok(zIso("2035-03-25"), "GK"), "Pascha – Vzkriesenie Pána a Zvestovanie presvätej Bohorodičke"); assert.equal(f("GK", "2035-03-25"), "biela");
  for (let r = 2026; r <= 2080; r++) assert.equal(poznamka(zIso(`${r}-03-25`), "GK"), null);
});
test("na jeden deň pripadne najviac jeden sviatok", () => {
  for (const o of ["RK", "GK"]) for (let r = 2026; r <= 2100; r++) { const d = sviatkyOd(zIso(`${r}-01-01`), o, 364).map(x => x[0]); assert.equal(new Set(d).size, d.length, `${o} ${r}`); }
});
