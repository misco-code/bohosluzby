// BOHOSLUZBY widget pre iPhone (appka Scriptable). Tento súbor si zavádzač sťahuje z verejného repa (raw.githubusercontent.com), takže opravy prídu samy.
const TYZ = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"], TYZ2 = ["ne", "po", "ut", "st", "št", "pi", "so"];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const zIso = s => { const [r, m, d] = s.split("-").map(Number); return new Date(r, m - 1, d, 12); };
const dm = s => { const d = zIso(s); return `${d.getDate()}. ${d.getMonth() + 1}.`; };

/** Nové dáta z webu; keď sieť nejde, posledné uložené. */
async function nacitaj(web) {
  const fm = FileManager.local(), f = fm.joinPath(fm.documentsDirectory(), "bohosluzby.json");
  try {
    const r = new Request(web + "data/widget.json"); r.timeoutInterval = 10;
    const t = await r.loadString(), d = JSON.parse(t);
    if (d.v === 1 && d.GK && d.RK) { fm.writeString(f, t); return d; }
  } catch (e) { console.log("sieť: " + e); }
  try { return fm.fileExists(f) ? JSON.parse(fm.readString(f)) : null; } catch (e) { return null; }
}

function kresli(d, obrad, velkost, teraz, web) {
  const w = new ListWidget(); w.url = web;
  const dnes = iso(teraz), x = d?.[obrad]?.dni?.[dnes];
  if (!x) { w.addText("Bohoslužby").font = Font.boldSystemFont(15); w.addText("Program sa zatiaľ nepodarilo načítať. Skús to s internetom.").font = Font.systemFont(12); w.refreshAfterDate = new Date(teraz.getTime() + 15 * 60000); return w; }
  const zamok = velkost.startsWith("accessory");
  const F = d.farby[x.f], farba = i => Color.dynamic(new Color(F.l[i]), new Color(F.d[i])), [plocha, karta, pismo, jemne, znacka, naZnacke] = [0, 1, 2, 3, 4, 5].map(farba);
  const text = (kam, t, font, f, riadky = 1) => { const a = kam.addText(String(t)); a.font = font; if (!zamok) a.textColor = f; a.lineLimit = riadky; if (riadky === 1) a.minimumScaleFactor = 0.8; return a; };
  const pevne = (kam, sirka, t, font, f) => { const s = kam.addStack(); s.size = new Size(sirka, 0); const a = text(s, t, font, f); s.addSpacer(); return a; }; // stĺpec pevnej šírky: časy sa neskrátia
  const minuty = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; }, ted = teraz.getHours() * 60 + teraz.getMinutes();
  const domov = d[obrad].nazov.replace(/^(GK|RK) /, "").replace("-", " "), nazov = ([, co, kde]) => co + (kde === domov ? "" : ", " + kde);
  const dalej = Object.keys(d[obrad].dni).filter(k => k > dnes).sort().flatMap(k => d[obrad].dni[k].p.map(p => [k, p]));

  // Uzamknutá obrazovka: najbližšia bohoslužba.
  if (zamok) {
    const p = x.p.find(p => minuty(p[0]) >= ted), n = p ? [dnes, p] : dalej[0], kedy = n ? (n[0] === dnes ? "dnes " : `${TYZ2[zIso(n[0]).getDay()]} ${dm(n[0])} `) + n[1][0] : "Bez programu";
    if (velkost === "accessoryInline") text(w, n ? `${kedy} ${n[1][1]}` : kedy, Font.systemFont(12));
    else { text(w, kedy, Font.boldSystemFont(14)); if (n) text(w, nazov(n[1]), Font.systemFont(12), null, velkost === "accessoryCircular" ? 1 : 2); }
  } else {
    const maly = velkost === "small", velky = velkost === "large" || velkost === "extraLarge";
    w.backgroundColor = plocha; w.setPadding(12, 14, 12, 14);
    const vrch = w.addStack(); vrch.centerAlignContent();
    const b = vrch.addStack(); b.backgroundColor = znacka; b.cornerRadius = 9; b.setPadding(2, 8, 2, 8); text(b, obrad === "RKJ" ? "RK Juh" : obrad, Font.boldSystemFont(12), naZnacke);
    vrch.addSpacer(8); text(vrch, maly ? `${TYZ2[teraz.getDay()]} ${dm(dnes)}` : `${TYZ[teraz.getDay()]} ${dm(dnes)}`, Font.boldSystemFont(maly ? 15 : 17), pismo);
    if (!maly) { vrch.addSpacer(); text(vrch, x.o.split(" · ")[0], Font.systemFont(11), jemne); }
    w.addSpacer(4); text(w, x.s, Font.boldSystemFont(maly ? 12 : 14), pismo, maly ? 2 : 1);
    if (!maly && x.sv && x.sv !== x.s) text(w, x.sv, Font.systemFont(12), jemne, velky ? 2 : 1);
    w.addSpacer(6);
    const max = maly ? 3 : velky ? 5 : 3, viac = x.p.length > max, ukaz = viac ? x.p.slice(-max) : x.p; // pri nedostatku miesta ostávajú tie neskoršie
    for (const p of ukaz) {
      const r = w.addStack(), minulo = minuty(p[0]) < ted - 60; r.centerAlignContent();
      const c = pevne(r, maly ? 44 : 52, p[0], Font.boldSystemFont(maly ? 13 : 15), minulo ? jemne : pismo); const n = text(r, nazov(p), Font.systemFont(maly ? 12 : 15), minulo ? jemne : pismo);
      if (minulo) c.textOpacity = n.textOpacity = 0.7;
      w.addSpacer(2);
    }
    if (!x.p.length) text(w, x.x, Font.systemFont(13), jemne, 2);
    // Zvyšok miesta: čo príde v ďalších dňoch.
    const miesto = velky ? 8 - Math.max(1, ukaz.length) + 1 : maly ? (x.p.length ? 0 : 1) : 3 - Math.max(1, ukaz.length);
    if (miesto > 0 && dalej.length) {
      let kam = w; if (velky) { w.addSpacer(6); kam = w.addStack(); kam.layoutVertically(); kam.backgroundColor = karta; kam.cornerRadius = 12; kam.setPadding(8, 10, 8, 10); }
      for (const [k, p] of dalej.slice(0, miesto)) {
        const r = kam.addStack(); r.centerAlignContent();
        const kedy = `${TYZ2[zIso(k).getDay()]} ${dm(k)} ${p[0]}`;
        if (maly) text(r, kedy, Font.boldSystemFont(12), pismo); else { pevne(r, 112, kedy, Font.boldSystemFont(12), pismo); text(r, nazov(p), Font.systemFont(13), pismo); r.addSpacer(); }
        kam.addSpacer(velky ? 4 : 2);
      }
    }
    w.addSpacer();
  }
  // iOS si čas obnovenia určuje sám, toto je len najskorší možný: o hodinu, najneskôr tesne po polnoci.
  const polnoc = new Date(teraz.getFullYear(), teraz.getMonth(), teraz.getDate() + 1, 0, 1); w.refreshAfterDate = new Date(Math.min(teraz.getTime() + 3600000, polnoc.getTime()));
  return w;
}

module.exports.kresli = kresli;
module.exports.spusti = async (zdroj, web = zdroj) => {
  // Parameter: nič = GK Trenčín, RK = RK Drietoma, JUH (alebo RK JUH) = RK Trenčín-Juh.
  const d = await nacitaj(zdroj), parameter = String(args.widgetParameter ?? "").trim().toUpperCase();
  const juh = /^(RK\s*-?\s*)?J(UH)?$/.test(parameter); // staré uložené dáta bez Juhu: aspoň rímskokatolícky program
  const obrad = juh && d?.RKJ ? "RKJ" : juh || parameter.startsWith("RK") ? "RK" : "GK";
  const w = kresli(d, obrad, config.widgetFamily ?? "large", new Date(), web);
  if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w); else await w.presentLarge();
};
