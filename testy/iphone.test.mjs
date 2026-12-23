// Scriptable beží len na iPhone; tu má náhradu jeho API, ktorá zapisuje strom a stráži nepodporované volania.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { zIso } from "../docs/liturgia.js";
import { zlozWidget } from "../zber/widget-json.mjs";
const citaj = p => readFile(new URL("../docs/" + p, import.meta.url), "utf8"), json = async p => JSON.parse(await citaj(p));
const prisny = (o, povolene) => new Proxy(o, { set(t, k, v) { if (!povolene.includes(k)) throw new Error("Scriptable nepozná vlastnosť " + String(k)); t[k] = v; return true; }, get(t, k) { if (typeof k === "string" && !(k in t) && !povolene.includes(k)) throw new Error("Scriptable nepozná " + k); return t[k]; } });
const zasobnik = typ => { const deti = []; const o = { typ, deti, addText: t => { const x = prisny({ text: t }, ["font", "textColor", "lineLimit", "minimumScaleFactor", "textOpacity", "url"]); deti.push(x); return x; }, addSpacer() {}, addStack: () => { const s = zasobnik("stack"); deti.push(s); return s; }, setPadding() {}, centerAlignContent() {}, layoutVertically() {} };
  return prisny(o, ["backgroundColor", "cornerRadius", "size", "url", "refreshAfterDate", "text"]); };
const texty = s => s.deti.flatMap(x => ("deti" in x ? [texty(x).join(" ")] : [x.text]));
const w = zlozWidget({ gk: { rows: [["2026-12-21", "17:00", "sv. liturgia"], ["2026-12-21", "18:00", "moleben"], ["2026-12-22", "17:00", "sv. liturgia"], ["2026-12-27", "16:00", "sv. liturgia", "Považská Bystrica"]].map(([date, time, what, where]) => ({ date, time, what, where })) }, rk: await json("data/rk.json"), svati: await json("data/svati.json"), css: await citaj("styl.css"), od: zIso("2026-12-21"), teraz: "x" });
const prostredie = async (extra = {}) => {
  const subory = {}, c = vm.createContext({ module: { exports: {} }, console: { log() {} }, ListWidget: function () { return zasobnik("widget"); }, Size: function (a, b) { this.a = a; this.b = b; }, Font: { boldSystemFont: n => n, systemFont: n => n }, Color: Object.assign(function (h) { assert.match(h, /^#[0-9A-F]{6}$/); this.h = h; }, { dynamic: (a, b) => [a, b] }),
    FileManager: { local: () => ({ documentsDirectory: () => "/d", joinPath: (a, b) => a + "/" + b, writeString: (f, t) => { subory[f] = t; }, readString: f => subory[f], fileExists: f => f in subory }) }, ...extra });
  vm.runInContext(await citaj("iphone/widget.js"), c); return { c, subory };
};
const T = new Date(2026, 11, 21, 17, 30);

test("iPhone widget: všetky veľkosti, oba obrady", async () => {
  const { kresli } = (await prostredie()).c.module.exports;
  for (const v of ["small", "medium", "large", "extraLarge", "accessoryInline", "accessoryRectangular", "accessoryCircular"]) for (const o of ["GK", "RK", "RKJ"]) assert.ok(texty(kresli(w, o, v, T, "u")).length, v + o);
  const t = texty(kresli(w, "GK", "large", T, "u")).join("\n"); assert.match(t, /GK pondelok 21\. 12\./); assert.match(t, /17:00 sv\. liturgia/); assert.match(t, /ut 22\. 12\. 17:00 sv\. liturgia/); assert.match(t, /sv\. liturgia, Považská Bystrica/);
  assert.deepEqual([...texty(kresli(w, "GK", "accessoryRectangular", T, "u"))], ["dnes 18:00", "moleben"]);
});
test("iPhone widget: bez dát to povie a skúsi znova", async () => { const { kresli } = (await prostredie()).c.module.exports; const x = kresli(null, "GK", "small", T, "u"); assert.match(texty(x).join(), /nepodarilo/); assert.equal(x.refreshAfterDate.getTime() - T.getTime(), 900000); });
test("iPhone widget: obnova najneskôr po polnoci", async () => { const { kresli } = (await prostredie()).c.module.exports; assert.equal(kresli(w, "GK", "small", new Date(2026, 11, 21, 23, 30), "u").refreshAfterDate.getTime(), new Date(2026, 11, 22, 0, 1).getTime()); });
test("iPhone zavádzač: stiahne kód aj dáta, bez siete použije uložené", async () => {
  let siet = true, nastaveny = null; const sub = {}, adresy = [];
  const fm = { documentsDirectory: () => "/d", joinPath: (a, b) => a + "/" + b, writeString: (f, t) => { sub[f] = t; }, readString: f => sub[f], fileExists: f => f in sub };
  const beh = async param => { const { c } = await prostredie({ FileManager: { local: () => fm }, args: { widgetParameter: param }, config: { widgetFamily: "medium", runsInWidget: true }, Script: { setWidget: x => { nastaveny = x; }, complete() {} },
      Request: function (u) { adresy.push(u); this.loadString = async () => { if (!siet) throw new Error("offline"); return u.endsWith("widget.js") ? citaj("iphone/widget.js") : JSON.stringify(w); }; } });
    c.importModule = f => { c.module = { exports: {} }; vm.runInContext(`(()=>{${sub[f]}})()`, c); return c.module.exports; };
    await vm.runInContext(`(async()=>{${await citaj("iphone/zavadzac.js")}})()`, c); return texty(nastaveny).join(" "); };
  assert.match(await beh(null), /^GK/); assert.match(await beh("juh"), /^RK Juh/); assert.match(await beh("RK JUH"), /^RK Juh/); siet = false; assert.match(await beh(" rk "), /^RK /);
  assert.ok(adresy.length && adresy.every(u => u.startsWith("https://raw.githubusercontent.com/misco-code/bohosluzby/main/docs/")), adresy.join());
  assert.equal(nastaveny.url, "https://bohosluzby.rodina-2b4.workers.dev/");
});
