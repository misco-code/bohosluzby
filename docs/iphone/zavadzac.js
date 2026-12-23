// Bohoslužby – widget pre iPhone. Kód sa sám aktualizuje z webu.
// Stránka je za prihlásením; kód a údaje widgetu sú verejné v repe (bez mien a úmyslov).
const ZDROJ = "https://raw.githubusercontent.com/misco-code/bohosluzby/main/docs/", WEB = "https://bohosluzby.rodina-2b4.workers.dev/";
const fm = FileManager.local(), subor = fm.joinPath(fm.documentsDirectory(), "bohosluzby-widget.js");
try {
  const r = new Request(ZDROJ + "iphone/widget.js"); r.timeoutInterval = 10;
  const kod = await r.loadString();
  if (kod.startsWith("// BOHOSLUZBY")) fm.writeString(subor, kod);
} catch (e) { console.log("Bez siete, použijem uložený kód: " + e); }
await importModule(subor).spusti(ZDROJ, WEB);
Script.complete();
