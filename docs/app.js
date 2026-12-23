import { casti, dnes, zIso, mesiacKluc, prvyDen, liturgia, sviatok, poznamka, sviatkyOd, SLOVA } from "./liturgia.js";

// RK má dve farnosti: RK = Drietoma, RKJ = Trenčín-Juh. Liturgia a svätci idú podľa obradu (RK), program podľa farnosti.
const FARNOST = { GK: "GK Trenčín", RK: "RK Drietoma", RKJ: "RK Trenčín-Juh" }, ZDROJ = { GK: "https://www.grkattn.sk/category/liturgicke-oznamy/", RK: "https://drietoma.fara.sk/Oznamy.htm", RKJ: "https://trencin.juh.nrb.sk/oznamy" };
const RK_FARNOSTI = [["RK", "Drietoma"], ["RKJ", "Trenčín-Juh"]];
const TYZ = ["nedeľa", "pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota"], TYZ2 = ["ne", "po", "ut", "st", "št", "pi", "so"];
const MES = ["január", "február", "marec", "apríl", "máj", "jún", "júl", "august", "september", "október", "november", "december"];
const KRIZ = { GK: "M8 1V23M5 4H11M2 10H14M4 15.5 12 19.5", RK: "M8 1V23M3 8H13" }; // GK: šikmá priečka má vyšší ľavý koniec
const MAX = 400;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const dm = n => { const c = casti(n); return c.d + ". " + c.m + "."; };
const oDni = n => (n === 0 ? "dnes" : n === 1 ? "zajtra" : `o ${n} ${n < 5 ? "dni" : "dní"}`);
const pamat = { daj(k) { try { return localStorage.getItem(k); } catch { return null; } }, uloz(k, v) { try { localStorage.setItem(k, v); } catch { /* bez pamäte ide všetko, len si nepamätá obrad */ } } };
const ikona = (d, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const VLAVO = ikona("M15 5 8 12l7 7"), VPRAVO = ikona("M9 5l7 7-7 7"), ZDIELAT = ikona("M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1", 20);

const stav = { obrad: pamat.daj("obrad") === "RK" ? "RK" : "GK", rk: pamat.daj("rk") === "RKJ" ? "RKJ" : "RK", den: dnes(), zalozka: "program", data: { GK: null, RK: null, RKJ: null, svati: null }, hotovo: false, instal: null, tip: false };
let posledneDnes = stav.den;
const kluc = () => (stav.obrad === "GK" ? "GK" : stav.rk); // čí program ukazujeme

// Appka beží aj ako jeden súbor s vloženými dátami (nastroje/jeden-subor.mjs).
const VLOZENE = globalThis.VLOZENE_DATA ?? null;
const nacitaj = async meno => { if (VLOZENE) return VLOZENE[meno]; const r = await fetch(`data/${meno}.json`, { cache: "no-cache" }); if (!r.ok) throw new Error(meno + ": " + r.status); return r.json(); };
const obnov = async () => {
  const [gk, rk, rkj, svati] = await Promise.allSettled(["gk", "rk", "rk-juh", "svati"].map(nacitaj));
  if (gk.value?.rows) stav.data.GK = gk.value;
  if (rk.value?.rows) stav.data.RK = rk.value;
  if (rkj.value?.rows) stav.data.RKJ = rkj.value;
  if (svati.value) stav.data.svati = svati.value;
  stav.hotovo = true; kresli();
};

const sluzby = () => (stav.data[kluc()]?.rows ?? []).map(r => ({ ...r, n: zIso(r.date) })).filter(r => Number.isFinite(r.n));
const svati = n => stav.data.svati?.[stav.obrad]?.[mesiacKluc(n)]?.[casti(n).d] ?? null;
const miesto = r => r.where ?? (/nov(é|om) mest/i.test(r.what) ? "Nové Mesto nad Váhom" : "Trenčín");

/** Prvý deň, na ktorý sa dá vrátiť: začiatok tohto týždňa, ale nie pred začiatkom mesiaca. Kalendár tak každý týždeň o riadok skráti. */
const najskor = d => Math.max(prvyDen(d), d - (casti(d).tyz + 6) % 7);
const denHtml = (dnesok, vsetky) => {
  const n = stav.den, moje = vsetky.filter(r => r.n === n), s = svati(n), pozn = poznamka(n, stav.obrad), posledny = vsetky.at(-1)?.n ?? -1;
  // Prázdny deň nesmie klamať: „bez bohoslužby“ píšeme len tam, kam program naozaj siaha.
  const prazdne = !stav.hotovo ? "Načítava sa…" : !stav.data[kluc()] ? "Program sa nepodarilo načítať." : n > posledny ? "Program na tento deň ešte nie je zverejnený." : n < (vsetky[0]?.n ?? Infinity) ? "Program na tento deň už nemáme." : "Bez bohoslužby v programe.";
  return `<section class="karta" aria-label="Zvolený deň">
    <div class="posun"><button data-krok="-1" aria-label="Predchádzajúci deň"${n <= najskor(dnesok) ? " disabled" : ""}>${VLAVO}</button>
      <div aria-live="polite"><div class="tyz">${n === dnesok ? "dnes · " : ""}${TYZ[casti(n).tyz]}</div><div class="datum">${dm(n)}</div></div>
      <button data-krok="1" aria-label="Nasledujúci deň"${n >= dnesok + MAX ? " disabled" : ""}>${VPRAVO}</button></div>
    <p class="svatec${s?.p ? " p" : ""}">${s?.s?.length ? s.s.map(esc).join(" · ") : ""}${s?.p ? " · prikázaný sviatok" : ""}${pozn ? `<small>${esc(pozn)}</small>` : ""}</p>
    <ul class="sluzby">${moje.length ? moje.map(r => `<li><b>${esc(r.time)}</b><div>${esc(r.what)}<small>${esc(miesto(r))}</small></div></li>`).join("") : `<li class="prazdne" style="display:block">${prazdne}</li>`}</ul>
  </section>`;
};
const programHtml = (dnesok, vsetky) => {
  const dalej = vsetky.filter(r => r.n >= dnesok), url = (kluc() === "RKJ" ? null : stav.data[kluc()]?.url) ?? ZDROJ[kluc()]; // Juh: dáta sú z rozpisu omší, odkaz vedie na oznamy
  return (dalej.length ? dalej.map(r => `<button class="riadok" data-den="${r.n}"><span class="znacka"><b>${TYZ2[casti(r.n).tyz]} ${dm(r.n)}</b>${esc(r.time)}</span><span>${esc(r.what)}<small>${esc(miesto(r))}</small></span></button>`).join("")
    : `<p class="prazdne" style="padding:14px 0">${stav.hotovo ? "Nový program ešte nie je zverejnený." : "Načítava sa…"}</p>`) + `<p style="padding:10px 0"><a href="${esc(url)}" target="_blank" rel="noopener">Všetky oznamy farnosti</a></p>`;
};
const sviatkyHtml = dnesok => sviatkyOd(dnesok, stav.obrad).map(([n, nazov, pozn]) => `<button class="riadok" data-den="${n}"><span class="znacka"><b>${dm(n)}</b>${casti(n).r}</span><span>${esc(nazov)}<small>${TYZ[casti(n).tyz]} · ${oDni(n - dnesok)}${pozn ? `<br>${esc(pozn)}` : ""}</small></span></button>`).join("");
const kalendarHtml = (dnesok, vsetky) => {
  const prvy = prvyDen(stav.den), dalsi = prvyDen(stav.den, 1), c = casti(prvy), maSluzbu = new Set(vsetky.map(r => r.n)), od = Math.max(prvy, najskor(dnesok)), odsadenie = (casti(od).tyz + 6) % 7; // minulé týždne sa neukazujú
  const bunka = n => {
    const sv = sviatok(n, stav.obrad), hl = !!(sv || svati(n)?.p), tr = [n < dnesok && "min", hl && "hl", n === dnesok && "dnes"].filter(Boolean).join(" ");
    const popis = `${dm(n)} ${TYZ[casti(n).tyz]}${n === dnesok ? ", dnes" : ""}${sv ? ", " + sv : hl ? ", prikázaný sviatok" : ""}${maSluzbu.has(n) ? ", bohoslužby" : ""}`;
    return `<button data-den="${n}" class="${tr}" aria-pressed="${n === stav.den}" aria-label="${esc(popis)}"><i>${casti(n).d}</i><b class="bod${hl ? " f" : maSluzbu.has(n) ? " s" : ""}"></b></button>`;
  };
  return `<div class="posun"><button data-mesiac="-1" aria-label="Predchádzajúci mesiac"${prvy <= prvyDen(dnesok) ? " disabled" : ""}>${VLAVO}</button><div class="mesiac">${MES[c.m - 1]} ${c.r}</div><button data-mesiac="1" aria-label="Nasledujúci mesiac"${dalsi > dnesok + MAX ? " disabled" : ""}>${VPRAVO}</button></div>
    <div class="mriezka">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span>${TYZ2[i]}</span>`).join("")}${"<div></div>".repeat(odsadenie)}${Array.from({ length: dalsi - od }, (_, i) => bunka(od + i)).join("")}</div>
    <div class="legenda"><div><b class="bod f"></b>sviatok</div><div><b class="bod s"></b>bohoslužby</div></div>`;
};
/** Vek programu: GK má pravidelne vychádzať raz za 1 – 2 týždne, RK raz za týždeň. */
const vekHtml = dnesok => {
  const at = Date.parse(stav.data[kluc()]?.at); if (isNaN(at)) return "";
  const n = dnes(new Date(at)), stary = dnesok - n > (stav.obrad === "GK" ? 14 : 8);
  return `<span>${stary ? "<b>Pozor, program môže byť starý.</b> " : ""}Program načítaný ${dm(n)}</span>`;
};
const tipHtml = () => {
  if (VLOZENE || pamat.daj("tip") === "nie" || matchMedia("(display-mode: standalone)").matches || navigator.standalone) return "";
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  if (!stav.instal && !ios) return "";
  return `<div class="tip"><span>${ios ? "Na plochu: v Safari ťukni na Zdieľať a vyber „Pridať na plochu“." : "Pridaj si kalendár na plochu ako appku."}</span><div>${ios ? "" : `<button data-instal>Pridať</button> &nbsp; `}<button data-tip>Skryť</button></div></div>`;
};

function kresli() {
  const dnesok = dnes(); if (stav.den < najskor(dnesok)) stav.den = dnesok; // appka otvorená cez polnoc na prelome mesiaca
  const n = stav.den, l = liturgia(stav.obrad, n), vsetky = sluzby(), sv = sviatok(n, stav.obrad), dalsi = sv ? null : sviatkyOd(n + 1, stav.obrad)[0];
  const zameranie = document.activeElement?.closest?.("[data-krok],[data-mesiac],[data-zalozka],[data-obrad],[data-rk],[data-den]"), atr = zameranie && [...zameranie.attributes].find(a => a.name.startsWith("data-"));
  document.documentElement.dataset.farba = l.farba;
  document.getElementById("app").innerHTML = `<h1 hidden>Sviatky a bohoslužby</h1>
  <div class="vrch">${["GK", "RK"].map(o => `<button class="obrad" data-obrad="${o}" aria-pressed="${o === stav.obrad}" aria-label="${FARNOST[o === "RK" ? stav.rk : o]}"><svg width="13" height="20" viewBox="0 0 16 24" aria-hidden="true"><path d="${KRIZ[o]}"/></svg>${o}</button>`).join("")}
    <button class="ram" id="domov" data-den="${dnesok}"${n === dnesok ? " disabled" : ""}>Dnes</button>${VLOZENE ? "" : `<button class="ram zdielat" data-zdielat aria-label="Poslať odkaz">${ZDIELAT}</button>`}</div>
  ${stav.obrad === "RK" ? `<div class="farnost" role="group" aria-label="Rímskokatolícka farnosť">${RK_FARNOSTI.map(([k, t]) => `<button data-rk="${k}" aria-pressed="${k === stav.rk}">${t}</button>`).join("")}</div>` : ""}
  <header><p class="obdobie">${l.obdobie} · ${SLOVA[l.farba]}</p><p class="sviatok">${esc(sv ?? (dalsi ? `${dalsi[1]} ${oDni(dalsi[0] - n)}` : ""))}</p></header>
  ${denHtml(dnesok, vsetky)}
  <section class="karta"><div class="zalozky" role="tablist">${[["program", "Program"], ["kalendar", "Kalendár"], ["sviatky", "Sviatky"]].map(([id, t]) => `<button role="tab" data-zalozka="${id}" aria-selected="${id === stav.zalozka}">${t}</button>`).join("")}</div>
    <div role="tabpanel">${{ program: programHtml, kalendar: kalendarHtml, sviatky: sviatkyHtml }[stav.zalozka](dnesok, vsetky)}</div></section>
  ${tipHtml()}${VLOZENE ? "" : `<p class="widget">${globalThis.KalendarAndroid ? `<button class="ram" data-widget>Pridať widget na plochu</button>` : `<a class="ram" href="navod.html">Appka a widget do telefónu</a>`}</p>`}<p class="pata">${vekHtml(dnesok)}<span>${FARNOST[kluc()]} · svätci podľa kalendára KBS</span></p>`;
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--plocha").trim());
  if (atr) document.querySelector(`[${atr.name}="${atr.value}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

const chod = n => { const d = dnes(); stav.den = Math.min(d + MAX, Math.max(najskor(d), n)); };
document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.obrad) { stav.obrad = d.obrad; pamat.uloz("obrad", d.obrad); }
  else if (d.rk) { stav.rk = d.rk; pamat.uloz("rk", d.rk); }
  else if (d.krok) chod(stav.den + +d.krok);
  else if (d.mesiac) { const p = prvyDen(stav.den, +d.mesiac), t = dnes(); chod(p === prvyDen(t) ? t : p); }
  else if (d.zalozka) stav.zalozka = d.zalozka;
  else if (d.den) { chod(+d.den); if (stav.zalozka !== "kalendar") scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  else if ("tip" in d) pamat.uloz("tip", "nie");
  else if ("widget" in d) { if (!KalendarAndroid.pridajWidget()) b.textContent = "Podrž prst na ploche → Widgety → Bohoslužby"; return; }
  else if ("instal" in d) { stav.instal?.prompt(); stav.instal = null; }
  else if ("zdielat" in d) { const url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({ title: "Sviatky a bohoslužby", url }); else { await navigator.clipboard.writeText(url); b.textContent = "✓"; } } catch { /* používateľ zavrel ponuku */ } return; }
  kresli();
});
addEventListener("beforeinstallprompt", e => { e.preventDefault(); stav.instal = e; kresli(); });
// Appka ostáva na iPhone otvorená celé dni: po návrate do nej posuň „dnes“ a načítaj nový program.
document.addEventListener("visibilitychange", () => { if (document.hidden) return; const d = dnes(); if (d !== posledneDnes) { if (stav.den === posledneDnes || stav.den < d) stav.den = d; posledneDnes = d; } kresli(); obnov(); });

kresli(); obnov();
if (!VLOZENE && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
