// Čítanie webov: HTML → naše JSON. Bez siete, aby sa dalo testovať na vzorkách.
import { den, casti, doIso, zIso } from "../docs/liturgia.js";

const ENT = { nbsp: " ", amp: "&", quot: "\"", apos: "'", lt: "<", gt: ">", ndash: "–", mdash: "—", hellip: "…", bdquo: "„", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", sbquo: "‚" };
const ent = (m, c) => { if (c[0] !== "#") return ENT[c.toLowerCase()] ?? m; const n = /^#x/i.test(c) ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; };
export const cisty = html => String(html ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?(p|div|br|li|td|tr|h\d|ul|ol)\b[^>]*>/gi, " ").replace(/<[^>]*>/g, "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, ent).replace(/[\s\u00A0]+/g, " ").trim();

const minuty = t => { const [h, m] = t.split(":"); return h * 60 + +m; };
export const podlaCasu = (a, b) => a.date.localeCompare(b.date) || minuty(a.time) - minuty(b.time);
const platnyCas = t => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t);

/** „27.12.“ bez roka → najbližší taký deň k dnešku. */
const najblizsi = (d, m, dnes) => {
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const r = casti(dnes).r;
  return [r - 1, r, r + 1].map(x => den(x, m, d)).sort((a, b) => Math.abs(a - dnes) - Math.abs(b - dnes))[0];
};

/** RK Drietoma: tabuľka z Wordu. Berieme IBA dátum, čas a miesto; stĺpec úmyslov (mená) sa nikdy neukladá. */
export const drietoma = (html, dnes) => {
  const text = html.replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, ""), rows = [];
  let d = null, plati = false;
  for (const [, tr] of text.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const bunky = [...tr.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m => cisty(m[1]));
    const datum = (bunky[0] ?? "").match(/^\D{0,5}(\d{1,2})\.\s?(\d{1,2})\./);
    const zvysok = (datum ? bunky.slice(2) : bunky).join(" ");
    const casy = [...zvysok.matchAll(/\b(\d{1,2}):(\d{2})\b/g)].map(m => +m[1] + ":" + m[2]).filter(platnyCas);
    const miesta = [...zvysok.matchAll(/DRIET|\bK\s?\S?\s?Z\b/g)].map(m => (m[0] === "DRIET" ? "Drietoma" : "Kostolná-Záriečie"));
    if (datum) { d = najblizsi(+datum[1], +datum[2], dnes); plati = d !== null; }
    else if (!casy.length) plati = false;
    if (plati) casy.forEach((t, i) => rows.push({ date: doIso(d), time: t, what: "sv. omša", where: miesta.length === casy.length ? miesta[i] : "Drietoma" }));
  }
  return rows.sort(podlaCasu).slice(0, 60);
};

/** RK Trenčín-Juh (faracms, trencin.juh.nrb.sk/bohosluzby): týždenný rozpis po dňoch.
 *  Berieme IBA dátum, čas, druh a miesto; úmysel (mená) a poznámky k dňu sa nikdy neukladajú. */
// Druh a miesto sú krátke slová; mená z úmyslov („+ Ján“, „za Jána“) ani dlhý text nepustíme.
const bezMena = (t, max) => t && t.length <= max && !/[+\d]|\bza\b/i.test(t);
export const trencinJuh = (html, dnes) => {
  const rows = [], videne = new Set();
  for (const blok of html.split(/<div\b[^>]*\bclass="[^"]*\bmass_dayitem\b[^"]*"/i).slice(1)) {
    const datum = cisty(blok.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1]).match(/(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/);
    if (!datum) continue;
    const d = den(+datum[3], +datum[2], +datum[1]);
    if (!Number.isFinite(d) || casti(d).d !== +datum[1] || casti(d).m !== +datum[2]) continue; // 31. 2. a podobne
    if (dnes != null && (d < dnes - 14 || d > dnes + 60)) continue; // preklep v roku
    for (const [, cely] of blok.matchAll(/<li\b[^>]*\bclass="[^"]*\bmass\b[^"]*"[^>]*>([\s\S]*?)<\/li>/gi)) {
      const li = cely.replace(/<span\b[^>]*\bclass="[^"]*\bumysel\b[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "").replace(/<small\b[\s\S]*?<\/small>/gi, "");
      const t = cisty(li.match(/<span class="time"[^>]*>([\s\S]*?)<\/span>/i)?.[1]).replace(/^(\d{1,2})[.:](\d{2})$/, (_, h, m) => +h + ":" + m);
      if (!platnyCas(t)) continue;
      // „Sv. omša, Trenčín Juh“ → druh a miesto; ďalšie časti za čiarkou zahodíme.
      const [co, kde] = cisty(li.match(/<b\b[^>]*>([\s\S]*?)<\/b>/i)?.[1]).split(/\s*,\s*/);
      const r = { date: doIso(d), time: t, what: bezMena(co, 40) ? co.replace(/^Sv\. /, "sv. ") : "sv. omša", where: bezMena(kde, 30) ? kde : "Trenčín Juh" };
      const k = Object.values(r).join("|");
      if (!videne.has(k)) { videne.add(k); rows.push(r); }
    }
  }
  return rows.sort(podlaCasu).slice(0, 80);
};
/** Web ukazuje len jeden týždeň: zo starých riadkov necháme posledných 7 dní pred začiatkom nového rozpisu. */
export const zlucTyzden = (stare, nove, dnes) => {
  const od = nove.reduce((m, r) => (r.date < m ? r.date : m), "9999"), hranica = doIso(dnes - 7);
  return [...(stare ?? []).filter(r => r.date < od && r.date >= hranica), ...nove].sort(podlaCasu);
};

// --- KBS: svätec dňa -------------------------------------------------------
const MENA = /(?<!\p{L})(pána|boha|spasiteľa|ježiša|krista|kristovom|kristovým|bohorodičky|ducha|päťdesiatnici|osvietení|osvietením|zachejovi|bohozjavenie)(?!\p{L})/gu;
const upokoj = s => (/\p{Lu}{3}/u.test(s) && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase().replace(MENA, w => w.charAt(0).toUpperCase() + w.slice(1)) : s);
/** Text jedného dňa → { s: [svätci a sviatky], p?: 1 = prikázaný sviatok } */
export const svatecDna = (obrad, t) => {
  const casti = t.replace(/_/g, " ").replace(/\s*\[\?!\]/g, "").replace(/\s+\d+\s*$/, "").replace(/PRIKÁZANÝ SVIATOK:\s*/gu, "").replace(/\s*#\S+/g, "").replace(/\s*\((ľubovoľná )?spomienka\)|\s*\(slávnosť[^)]*\)|\s*\(Pôst [^)]*\)|\s*\(sviatok\)/gu, "")
    .replace(obrad === "GK" ? /\([^)]*\)|\/[^/]*\//g : /$^/, " ").split(/\s+alebo(?=\s|$)/u)
    .map(x => x.split(/\s+-\s+/).map(y => upokoj(y.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim())).filter(y => y && !/^(prikázaný|odporúčaný) sviatok$|^presun |^(začiatok )?predpôstne(ho)? obdobi/iu.test(y)).join(" – "))
    .filter(x => x && !/aliturgick|hlas,|^(buď|alebo):?$/iu.test(x));
  const hlavne = casti.filter(x => !/týždňa (po|v) |^(pondelok|utorok|streda|štvrtok|piatok|sobota) (po|pred|v|vo) /iu.test(x));
  const den = { s: [...new Set(hlavne.length ? hlavne : casti)].slice(0, 3) };
  if (/prikázaný sviatok/iu.test(t)) den.p = 1;
  return den;
};
export const kbsMesiac = (obrad, html) => {
  const von = {};
  for (const [, d, , title] of html.matchAll(/for=['"]tab_\d{6}(\d{2})['"][^>]*?title=(['"])([\s\S]*?)\2/g)) von[+d] = svatecDna(obrad, cisty(title));
  return von;
};

/** Kontrola gk.json – či už ho zapísal človek, úloha alebo model. Vráti len platné riadky. */
export const overGk = d => {
  if (!d || typeof d !== "object" || !Array.isArray(d.rows)) throw new Error("gk.json: chýba pole rows");
  if (isNaN(Date.parse(d.at))) throw new Error("gk.json: neplatné at");
  const url = String(d.url ?? "").startsWith("https://www.grkattn.sk/") ? d.url : "https://www.grkattn.sk/";
  const rows = d.rows.filter(r => r && Number.isFinite(zIso(r.date)) && platnyCas(String(r.time ?? "").trim()))
    .map(r => ({ date: r.date, time: r.time.trim().replace(/^0(\d:)/, "$1"), what: String(r.what ?? "").trim().slice(0, 60) || "sv. liturgia", ...(r.where ? { where: String(r.where).slice(0, 40) } : {}) })).sort(podlaCasu).slice(0, 60);
  return { at: d.at, url, obrazky: Array.isArray(d.obrazky) ? d.obrazky.filter(o => String(o).startsWith("https://www.grkattn.sk/")).slice(0, 12) : [], rows };
};
/** Program z WordPress API: príspevky s rozsahom dátumov v názve → [{ url, datum, obrazky }] od najnovšieho, obrázky v plnej veľkosti. */
export const gkPrispevky = prispevky => prispevky.filter(p => /\d{1,2}\.\s*(\d{1,2}\.\s*(\d{4}\s*)?)?(–|-|&#8211;)\s*\d{1,2}\.\s*\d{1,2}\./.test(p.title?.rendered ?? "")).map(p => ({
  url: p.link, datum: String(p.date).slice(0, 10),
  obrazky: [...new Set([...String(p.content?.rendered).matchAll(/https:\/\/www\.grkattn\.sk\/[^\s"'<>]*(?:bohosluzobny|liturgicky)[-_]program[^\s"'<>]*?\.jpe?g/gi)].map(m => m[0].replace(/-\d+x\d+(?=\.jpe?g$)/i, "")))],
}));
/** Nové týždne nahradia tie isté staré týždne; ostatné riadky (napr. zvyšok tohto týždňa) ostanú. */
const pondelok = iso => { const n = zIso(iso); return n - (casti(n).tyz + 6) % 7; };
export const zlucGk = (stare, nove, dnes) => { const t = new Set(nove.map(r => pondelok(r.date))); return [...stare.filter(r => !t.has(pondelok(r.date))), ...nove].filter(r => zIso(r.date) >= dnes - 7).sort(podlaCasu); };
