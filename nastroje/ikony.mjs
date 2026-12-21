// PNG ikony z trojramenného kríža (farby z design/logo/ikona-aplikacie.svg). Spusti: node nastroje/ikony.mjs (potrebuje Playwright)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="100%" height="100%"><rect width="120" height="120" fill="#3B2C20"/><circle cx="60" cy="60" r="42" fill="#D9AC59" opacity=".16"/><g transform="translate(37.6 26.4) scale(2.8)" fill="none" stroke="#F2D479" stroke-width="2" stroke-linecap="round"><path d="M8 1V23M5 4H11M2 10H14M4 15.5 12 19.5"/></g></svg>`;
const b = await chromium.launch(), p = await b.newPage();
for (const v of [180, 192, 512]) { await p.setViewportSize({ width: v, height: v }); await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: fileURLToPath(new URL(`../docs/ikony/ikona-${v}.png`, import.meta.url)) }); }
await b.close();
