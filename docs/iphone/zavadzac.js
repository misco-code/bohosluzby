// Bohoslužby – widget pre iPhone. Kód sa sám aktualizuje z webu.
const WEB = "https://misco-code.github.io/bohosluzby/";
const fm = FileManager.local(), subor = fm.joinPath(fm.documentsDirectory(), "bohosluzby-widget.js");
try {
  const r = new Request(WEB + "iphone/widget.js"); r.timeoutInterval = 10;
  const kod = await r.loadString();
  if (kod.startsWith("// BOHOSLUZBY")) fm.writeString(subor, kod);
} catch (e) { console.log("Bez siete, použijem uložený kód: " + e); }
await importModule(subor).spusti(WEB);
Script.complete();
