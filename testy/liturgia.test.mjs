import test from "node:test";
import assert from "node:assert/strict";
import { velkaNoc, doIso, zIso, liturgia, sviatok, sviatkyOd } from "../docs/liturgia.js";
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
