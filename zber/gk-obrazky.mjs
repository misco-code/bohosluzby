// Zistí, či farnosť Trenčín zverejnila nový program. Ak áno, stiahne obrázky do zadaného priečinka, aby ich prečítal Claude (postup: zber/GK-ULOHA.md).
// Použitie: node zber/gk-obrazky.mjs <priečinok>   · Vypíše „NIC-NOVE“ alebo JSON { url, obrazky, subory }.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { gkPrispevok } from "./parsery.mjs";
const API = "https://www.grkattn.sk/wp-json/wp/v2/posts?per_page=5&_fields=date,link,title,content";
const ok = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r; };
const kam = process.argv[2]; if (!kam) throw new Error("Chýba priečinok");
const novy = gkPrispevok(await (await ok(API)).json());
if (!novy) throw new Error("V posledných 5 príspevkoch nie je obrázok programu (zmenili sa názvy súborov?)");
const stary = JSON.parse(await readFile(new URL("../docs/data/gk.json", import.meta.url), "utf8"));
if (stary.url === novy.url && JSON.stringify(stary.obrazky) === JSON.stringify(novy.obrazky)) console.log("NIC-NOVE");
else {
  await mkdir(kam, { recursive: true });
  novy.subory = await Promise.all(novy.obrazky.map(async (u, i) => { const f = join(kam, `gk-${i + 1}.jpg`); await writeFile(f, Buffer.from(await (await ok(u)).arrayBuffer())); return f; }));
  console.log(JSON.stringify(novy, null, 1));
}
