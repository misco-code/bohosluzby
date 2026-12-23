// Liturgický kalendár: sviatky, obdobia a farby. Čistý výpočet bez siete.
// Deň = celé číslo, počet dní od 1. 1. 1970 (bez časových pásiem).
// Obidva obrady na Slovensku: gregoriánsky kalendár a spoločná Veľká noc.

const DEN_MS = 86400000;
export const den = (r, m, d) => Date.UTC(r, m - 1, d) / DEN_MS;
export const casti = n => { const d = new Date(n * DEN_MS); return { r: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), tyz: d.getUTCDay() }; };
export const zIso = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? ""); if (!m) return NaN; const n = den(+m[1], +m[2], +m[3]); return doIso(n) === s ? n : NaN; };
export const doIso = n => new Date(n * DEN_MS).toISOString().slice(0, 10);
export const mesiacKluc = n => doIso(n).slice(0, 7);
export const prvyDen = (n, posun = 0) => { const c = casti(n); return Date.UTC(c.r, c.m - 1 + posun, 1) / DEN_MS; };
export const dnes = (kedy = new Date()) => zIso(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava" }).format(kedy));

export const velkaNoc = r => {
  const a = r % 19, b = Math.floor(r / 100), c = r % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114;
  return den(r, Math.floor(x / 31), x % 31 + 1);
};

const kluceRoka = r => {
  const e = velkaNoc(r), F = (m, d) => den(r, m, d), tyz = n => casti(n).tyz;
  const vianoce = F(12, 25), zjavenie = F(1, 6), jozef = F(3, 19), zvest = F(3, 25), pocatie = F(12, 8), jan = F(6, 24), peter = F(6, 29);
  return {
    e, F, tyz, vianoce, zjavenie, zvest,
    advent: vianoce - (tyz(vianoce) || 7) - 21,
    krst: zjavenie + 7 - tyz(zjavenie),
    // Slávnosti, ktoré sa v RK prekladajú, keď padnú na nedeľu alebo do Veľkého týždňa.
    jozefRK: jozef >= e - 7 && jozef < e ? e - 8 : tyz(jozef) === 0 ? jozef + 1 : jozef,
    zvestRK: zvest >= e - 7 && zvest <= e + 7 ? e + 8 : tyz(zvest) === 0 ? zvest + 1 : zvest,
    pocatieRK: tyz(pocatie) === 0 ? pocatie + 1 : pocatie,
    // Božie Telo a Srdce Ježišovo majú prednosť, svätec ide o deň skôr. Vzor: 24. 6. 2022 určila Kongregácia pre bohoslužbu.
    // Najbližšie v roku 2033; pre Božie Telo (2038) a Petra a Pavla (2057) je to len obdoba, platí, čo raz vyhlási KBS.
    janRK: [e + 60, e + 68].includes(jan) ? jan - 1 : jan, peterRK: [e + 60, e + 68].includes(peter) ? peter - 1 : peter,
  };
};

const dm = n => `${casti(n).d}. ${casti(n).m}.`;
/** RK: na jeden deň pripadne len jeden sviatok. Kto má prednosť, ostáva; druhý sa prekladá, alebo v tom roku vypadne.
 *  Vráti { sviatky, pozn: Map(deň → poznámka) }; poznámka je aj na pôvodnom dni, na ktorý žiadny sviatok zo zoznamu nepripadá. */
const prednostRK = (sviatky, { F, tyz, vianoce, jozefRK, zvestRK, pocatieRK, janRK, peterRK }) => {
  const pozn = new Map(), vypadli = [], inyNa = (n, nazov) => sviatky.some(x => x[0] === n && x[1] !== nazov);
  for (const [bolo, je, nazov] of [[F(3, 19), jozefRK, "Sv. Jozef"], [F(3, 25), zvestRK, "Zvestovanie Pána"], [F(12, 8), pocatieRK, "Nepoškvrnené počatie Panny Márie"], [F(6, 24), janRK, "Narodenie sv. Jána Krstiteľa"], [F(6, 29), peterRK, "Sv. Peter a Pavol"]])
    if (bolo !== je) { pozn.set(bolo, `${inyNa(bolo, nazov) ? "má prednosť, " : ""}${nazov} sa slávi ${dm(je)}`); pozn.set(je, `preložené z ${dm(bolo)}`); }
  // Sviatky svätých, ktoré ustupujú nedeli a neprekladajú sa.
  if (tyz(vianoce + 1) === 0) { vypadli.push("Sv. Štefan"); pozn.set(vianoce + 1, "má prednosť, Sv. Štefan sa tento rok neslávi"); }
  if (tyz(F(9, 8)) === 0) { vypadli.push("Narodenie Panny Márie"); pozn.set(F(9, 8), "nedeľa má prednosť, Narodenie Panny Márie sa tento rok neslávi"); }
  return { sviatky: sviatky.filter(x => !vypadli.includes(x[1])).map(([n, t]) => (pozn.has(n) ? [n, t, pozn.get(n)] : [n, t])), pozn };
};
/** GK: sviatky sa neprekladajú, ale spájajú. */
const spojGK = sviatky => sviatky.reduce((von, [n, s]) => { const p = von.at(-1); if (p?.[0] === n) p[1] += ` a ${s}`; else von.push([n, s]); return von; }, []);

const rok = (r, obrad) => {
  const k = kluceRoka(r), { e, F, tyz, vianoce, advent, zjavenie, krst, zvest, jozefRK, zvestRK, pocatieRK, janRK, peterRK } = k;
  if (obrad === "RK") return prednostRK([
    [F(1, 1), "Panny Márie Bohorodičky"], [zjavenie, "Zjavenie Pána"], [krst, "Krst Krista Pána"], [F(2, 2), "Obetovanie Pána"], [e - 46, "Popolcová streda"],
    [jozefRK, "Sv. Jozef, ženích Panny Márie"], [zvestRK, "Zvestovanie Pána"], [e - 7, "Kvetná nedeľa"], [e - 3, "Zelený štvrtok"], [e - 2, "Veľký piatok"], [e - 1, "Biela sobota"],
    [e, "Veľkonočná nedeľa"], [e + 7, "Nedeľa Božieho milosrdenstva"], [e + 39, "Nanebovstúpenie Pána"], [e + 49, "Zoslanie Ducha Svätého"], [e + 56, "Najsvätejšia Trojica"],
    [e + 60, "Najsvätejšie Kristovo telo a krv"], [e + 68, "Najsvätejšie Srdce Ježišovo"], [janRK, "Narodenie sv. Jána Krstiteľa"], [peterRK, "Sv. Peter a Pavol"], [F(7, 5), "Sv. Cyril a Metod"],
    [F(8, 6), "Premenenie Pána"], [F(8, 15), "Nanebovzatie Panny Márie"], [F(9, 8), "Narodenie Panny Márie"], [F(9, 14), "Povýšenie Svätého kríža"], [F(9, 15), "Sedembolestná Panna Mária"],
    [F(11, 1), "Všetkých svätých"], [F(11, 2), "Spomienka na všetkých verných zosnulých"], [advent - 7, "Krista Kráľa"], [advent, "1. adventná nedeľa"], [advent + 7, "2. adventná nedeľa"],
    [advent + 14, "3. adventná nedeľa"], [advent + 21, "4. adventná nedeľa"], [pocatieRK, "Nepoškvrnené počatie Panny Márie"], [vianoce, "Narodenie Pána"], [vianoce + 1, "Sv. Štefan"],
    [tyz(vianoce) === 0 ? F(12, 30) : vianoce + 7 - tyz(vianoce), "Svätá rodina"],
  ].sort((a, b) => a[0] - b[0]), k);
  return { sviatky: spojGK([
    [F(1, 1), "Obrezanie Pána"], [zjavenie, "Bohozjavenie Pána"], [F(2, 2), "Stretnutie Pána"], [e - 7, "Kvetná nedeľa"], [e - 3, "Veľký štvrtok"], [e - 2, "Veľký piatok"],
    [e, "Pascha – Vzkriesenie Pána"], [e + 7, "Tomášova nedeľa"], [e + 39, "Nanebovstúpenie Pána"], [e + 49, "Päťdesiatnica"], [e + 56, "Nedeľa všetkých svätých"],
    [F(6, 24), "Narodenie sv. Jána Krstiteľa"], [F(6, 29), "Sv. Peter a Pavol"], [F(7, 5), "Sv. Cyril a Metod"], [F(8, 6), "Premenenie Pána"], [F(8, 15), "Zosnutie presvätej Bohorodičky"],
    [F(8, 29), "Sťatie sv. Jána Krstiteľa"], [F(9, 8), "Narodenie presvätej Bohorodičky"], [F(9, 14), "Povýšenie úctyhodného Kríža"], [F(11, 21), "Vstup presvätej Bohorodičky do chrámu"],
    [F(12, 6), "Sv. Mikuláš"], [F(12, 8), "Počatie presvätej Bohorodičky sv. Annou"], [vianoce, "Narodenie Pána"],
    [zvest, "Zvestovanie presvätej Bohorodičke"], // posledné: pri spojení s Kvetnou nedeľou či Paschou ide v názve za ne
  ].sort((a, b) => a[0] - b[0])), pozn: new Map() };
};
/** Hlavné sviatky roka: [[deň, názov, poznámka o prednosti?], …], na každý deň najviac jeden. */
export const sviatkyRoka = (r, obrad) => rok(r, obrad).sviatky;
export const sviatok = (n, obrad) => sviatkyRoka(casti(n).r, obrad).find(([d]) => d === n)?.[1] ?? null;
/** Poznámka o prednosti alebo preložení (len RK), inak null. */
export const poznamka = (n, obrad) => rok(casti(n).r, obrad).pozn.get(n) ?? null;
/** Sviatky od dňa n (vrátane) na `dni` dní dopredu. */
export const sviatkyOd = (n, obrad, dni = 366) => { const r = casti(n).r; return [r, r + 1].flatMap(x => sviatkyRoka(x, obrad)).filter(([d]) => d >= n && d <= n + dni); };

export const SLOVA = { fialova: "fialové rúcho", ruzova: "ružové rúcho", zelena: "zelené rúcho", cervena: "červené rúcho", bordova: "bordové rúcho", modra: "modré rúcho", cierna: "čierne rúcho", biela: "biele rúcho", zlata: "zlaté rúcho" };

const obdobieGK = (n, { e, F, vianoce }) =>
  n >= F(11, 15) && n < vianoce ? "Filipovka" : n >= vianoce || n <= F(1, 14) ? "Vianočné obdobie" : n >= e - 70 && n < e - 48 ? "Predpôstne obdobie"
  : n >= e - 48 && n < e - 7 ? "Veľký pôst" : n >= e - 7 && n < e ? "Veľký týždeň" : n >= e && n < e + 7 ? "Svetlý týždeň" : n >= e + 7 && n <= e + 49 ? "Veľkonočné obdobie"
  : n >= e + 57 && n < F(6, 29) ? "Petrov pôst" : "Obdobie po Päťdesiatnici";

/** Farba rúcha v GK, slovenská prax: pôsty bordové. Čierna sa u nás nepoužíva; `cierna: true` je pripravené pre budúce
 *  nastavenie „naša cirkev používa čiernu“ (Veľký piatok a Veľká sobota). Poradie riadkov = prednosť. */
const farbaGK = (n, obdobie, { e, F, tyz, vianoce, zjavenie, zvest }, cierna) => {
  const je = (...dni) => dni.includes(n), t = tyz(n);
  if (cierna && je(e - 2, e - 1)) return "cierna";                                        // Veľký piatok, Veľká sobota
  if (je(e - 3, F(8, 29), F(9, 14))) return "cervena";                                     // Veľký štvrtok, Sťatie Jána, Povýšenie Kríža
  if (je(e - 7, e + 49, e + 50)) return "zelena";                                          // Kvetná nedeľa, Päťdesiatnica
  if (je(e)) return "biela";                                                               // Pascha aj vtedy, keď je v ten deň Zvestovanie
  if (je(zvest, F(8, 15), F(9, 8), F(11, 21), F(12, 8))) return "modra";                   // bohorodičkine sviatky
  if (je(vianoce, F(1, 1), zjavenie, F(2, 2), e + 39, F(8, 6)) || obdobie === "Svetlý týždeň") return "biela"; // Pánove sviatky
  if (je(F(6, 24), F(6, 29), F(7, 5), F(12, 6)) || t === 0) return "zlata";                // svätí a nedele (aj v pôstoch)
  if (["Filipovka", "Petrov pôst", "Veľký týždeň"].includes(obdobie) || (obdobie === "Veľký pôst" && t <= 5)) return "bordova"; // soboty pôstu ostávajú zlaté
  return "zlata";
};

const obdobieRK = (n, { e, vianoce, advent, krst }) =>
  n >= advent && n < vianoce ? "Advent" : n >= vianoce || n <= krst ? "Vianočné obdobie" : n >= e - 46 && n < e - 3 ? "Pôstne obdobie"
  : n >= e - 3 && n < e ? "Veľkonočné trojdnie" : n >= e && n <= e + 49 ? "Veľkonočné obdobie" : "Cezročné obdobie";

/** Farba rúcha v RK: hlavné sviatky, inak obdobie. Spomienky jednotlivých svätých farbu nemenia. */
const farbaRK = (n, obdobie, { e, F, tyz, advent, jozefRK, zvestRK, pocatieRK, janRK, peterRK }) => {
  const ned = tyz(n) === 0;
  const cervena = [peterRK, F(9, 14), e - 7, e - 2, e + 49, ...(ned ? [] : [F(12, 26), F(12, 28)])];
  const biela = [F(1, 1), F(1, 6), F(2, 2), jozefRK, zvestRK, e - 3, janRK, F(7, 5), F(8, 6), F(8, 15), F(9, 15), F(11, 1), advent - 7, pocatieRK, e + 56, e + 60, e + 68, ...(ned ? [] : [F(9, 8)])];
  if (cervena.includes(n)) return "cervena";
  if (biela.includes(n)) return "biela";
  if (n === F(11, 2)) return "fialova";
  if (n === advent + 14 || n === e - 21) return "ruzova";
  return { "Advent": "fialova", "Pôstne obdobie": "fialova", "Veľkonočné trojdnie": "fialova", "Cezročné obdobie": "zelena" }[obdobie] ?? "biela";
};

export const liturgia = (obrad, n, { cierna = false } = {}) => {
  const k = kluceRoka(casti(n).r), obdobie = (obrad === "GK" ? obdobieGK : obdobieRK)(n, k);
  return { obdobie, farba: obrad === "GK" ? farbaGK(n, obdobie, k, cierna) : farbaRK(n, obdobie, k) };
};
