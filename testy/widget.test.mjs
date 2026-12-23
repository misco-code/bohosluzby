import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { zIso, SLOVA } from "../docs/liturgia.js";
import { zlozWidget, farbyZCss } from "../zber/widget-json.mjs";
const css = await readFile(new URL("../docs/styl.css", import.meta.url), "utf8");

test("farby: každá má 6 plných hex hodnôt pre svetlý aj tmavý režim", () => {
  const f = farbyZCss(css); assert.deepEqual(Object.keys(f), Object.keys(SLOVA));
  for (const x of Object.values(f)) for (const r of [x.l, x.d]) { assert.equal(r.length, 6); for (const h of r) assert.match(h, /^#[0-9A-F]{6}$/); }
  assert.equal(f.bordova.l[0], "#5C1428"); assert.equal(f.bordova.d[0], "#3E0C1A"); assert.notEqual(f.biela.l[2], f.biela.d[2]);
});
test("deň pre widget", () => {
  const gk = { at: "2026-12-21T11:00:00Z", rows: [{ date: "2026-12-21", time: "17:00", what: "sv. liturgia" }, { date: "2026-12-25", time: "16:00", what: "sv. liturgia", where: "Považská Bystrica" }] };
  const w = zlozWidget({ gk, rk: null, svati: { GK: { "2026-12": { 21: { s: ["Svätá Juliána"] }, 25: { s: ["Narodenie"], p: 1 } } } }, css, od: zIso("2026-12-21"), teraz: "x" }), d = w.GK.dni;
  assert.deepEqual(d["2026-12-21"], { f: "bordova", o: "Filipovka · bordové rúcho", s: "Narodenie Pána o 4 dni", sv: "Svätá Juliána", p: [["17:00", "sv. liturgia", "Trenčín"]] });
  assert.equal(d["2026-12-22"].x, "Bez bohoslužby"); assert.equal(d["2026-12-25"].h, 1); assert.equal(d["2026-12-25"].p[0][2], "Považská Bystrica");
  assert.equal(d["2026-12-26"].x, "Program ešte nie je zverejnený"); assert.equal(Object.keys(d).length, 90); assert.equal(w.RK.dni["2026-12-21"].x, "Program ešte nie je zverejnený");
});
test("RK Trenčín-Juh má vlastný program, liturgiu podľa RK", () => {
  const rkj = { at: "2026-12-21T11:00:00Z", rows: [{ date: "2026-12-21", time: "18:30", what: "sv. omša", where: "Trenčín Juh" }, { date: "2026-12-24", time: "23:59", what: "sv. omša", where: "Trenčín Juh" }] };
  const w = zlozWidget({ gk: null, rk: null, rkj, svati: null, css, od: zIso("2026-12-21"), teraz: "x" });
  assert.equal(w.RKJ.nazov, "RK Trenčín-Juh"); assert.deepEqual(w.RKJ.dni["2026-12-24"].p, [["23:59", "sv. omša", "Trenčín Juh"]]);
  assert.equal(w.RKJ.dni["2026-12-21"].f, w.RK.dni["2026-12-21"].f); assert.equal(w.RKJ.dni["2026-12-22"].x, "Bez bohoslužby");
});
test("kalendár a záložka Sviatky: rozsah dní a zoznam sviatkov", () => {
  const w = zlozWidget({ gk: null, rk: null, rkj: null, svati: null, css, od: zIso("2026-12-01"), po: zIso("2028-01-27"), teraz: "x" });
  const k = Object.keys(w.RK.dni); assert.equal(k[0], "2026-12-01"); assert.equal(k.at(-1), "2028-01-27");
  for (const o of ["GK", "RK", "RKJ"]) for (const [d] of w[o].sviatky) assert.equal(w[o].sviatky.filter(([e, s]) => e === d && s === w[o].dni[d].s).length, 1);
  assert.ok(w.GK.sviatky.some(([d]) => d === "2026-12-25")); assert.deepEqual(w.RKJ.sviatky, w.RK.sviatky);
  assert.match(w.RK.dni["2027-12-26"].sv, /má prednosť, Sv\. Štefan/); assert.equal(w.RK.sviatky.find(([d]) => d === "2027-04-05")[2], "preložené z 25. 3.");
});
