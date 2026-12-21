"""Prečíta obrázok programu GK Trenčín (tabuľka z Wordu uložená ako JPG) bez AI: rozreže ju podľa čiar a bunky prečíta Tesseractom.

Zásada: radšej nič ako zle. Keď čokoľvek nesedí (počet dní, dátumy, časy v dvoch nezávislých čítaniach), skončí chybou a nič nezapíše.
Mená: riadky s úmyslom (stredný stĺpec, „+“ alebo „*“) sa nikdy nedostanú do výstupu.

Použitie: python3 zber/gk_ocr.py <dátum príspevku RRRR-MM-DD> obrazok.jpg [ďalšie.jpg]  → JSON pole riadkov na stdout
Potrebuje: tesseract-ocr, tesseract-ocr-slk, python3-pil, python3-numpy
"""
import json, re, subprocess, sys, io
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
import numpy as np
from PIL import Image


class Nesedi(Exception):
    pass


def skupiny(maska):
    """Súvislé úseky True → [(od, do)]."""
    von, od = [], None
    for i, m in enumerate(list(maska) + [False]):
        if m and od is None: od = i
        elif not m and od is not None: von.append((od, i - 1)); od = None
    return von


def ocr(img, psm=6):
    b = io.BytesIO(); img.save(b, "PNG")
    r = subprocess.run(["tesseract", "-", "-", "-l", "slk", "--psm", str(psm)], input=b.getvalue(), capture_output=True, env={"OMP_THREAD_LIMIT": "1", "PATH": "/usr/bin:/usr/local/bin:/bin"})
    if r.returncode: raise Nesedi("tesseract: " + r.stderr.decode()[:200])
    return [x.strip() for x in r.stdout.decode().splitlines() if x.strip()]


def vyrez(a, y0, y1, x0, x1, mierka=1.0):
    c = a[y0:y1, x0:x1]
    if not c.size: return None
    podklad = float(np.median(c)); c = np.clip(c.astype(float) * 255 / max(podklad, 1), 0, 255)
    if (c < 120).sum() < 40: return None  # prázdna bunka
    im = Image.fromarray(c.astype("uint8"))
    if mierka != 1: im = im.resize((round(im.width * mierka), round(im.height * mierka)), Image.LANCZOS)
    p = Image.new("L", (im.width + 40, im.height + 40), 255); p.paste(im, (20, 20))
    return p


def riadky(a, y0, y1, x0, x1, vyska):
    """Pravý stĺpec po riadkoch: písmo má rôznu veľkosť, preto sa každý riadok zväčší na rovnakú výšku a číta sám.
    Riadok s atramentom, ktorý sa neprečíta, je chyba – inak by bohoslužba potichu vypadla."""
    c = a[y0:y1, x0:x1].astype(float); c = np.clip(c * 255 / max(float(np.median(c)), 1), 0, 255); tm = c < 130
    pasy = [list(p) for p in skupiny(tm.sum(axis=1) > 0) if p[1] > p[0]]
    i = 0
    while i < len(pasy) - 1:  # mäkčene a dĺžne nad písmenami tvoria vlastný úzky pás → patria k riadku pod nimi
        if pasy[i][1] - pasy[i][0] < 11 and pasy[i + 1][0] - pasy[i][1] < 9: pasy[i + 1][0] = pasy[i][0]; del pasy[i]
        else: i += 1
    von = []
    for o, d in pasy:
        if d - o < 10 or tm[o:d + 1].sum() < 60: continue  # smietka
        xs = np.flatnonzero(tm[o:d + 1].any(axis=0)); im = Image.fromarray(c[o:d + 1, max(xs[0] - 3, 0):xs[-1] + 4].astype("uint8"))
        k = vyska / im.height; im = im.resize((max(1, round(im.width * k)), vyska), Image.LANCZOS)
        pl = Image.new("L", (im.width + 60, vyska + 40), 255); pl.paste(im, (30, 20))
        t = " ".join(ocr(pl, 7))
        if not re.search(r"\w", t): raise Nesedi(f"neprečítaný riadok v pravom stĺpci (výška {d - o} px): {t!r}")
        von.append(re.sub(r"\(\s*cs[^)]{0,3}\)?$", "(csl.)", t))
    return von


def tabulka(cesta):
    """→ (pole najtmavších kanálov, zvislé čiary, vodorovné hranice dní)"""
    im = Image.open(cesta).convert("RGB")
    if im.width != 1810: im = im.resize((1810, round(im.height * 1810 / im.width)), Image.LANCZOS)
    a = np.asarray(im).min(axis=2); tm = a < 140; h, w = tm.shape
    zv = [(o + d) // 2 for o, d in skupiny(tm[int(h * .12):].sum(axis=0) > h * .38)]
    if len(zv) != 4: raise Nesedi(f"čakám 4 zvislé čiary tabuľky, našiel som {len(zv)}")
    x0, x1, x2, x3 = zv
    vod = skupiny(tm[:, x0 + 6:x1 - 6].mean(axis=1) > .85)
    dni = [(a_[1] + 1, b_[0]) for a_, b_ in zip(vod, vod[1:]) if b_[0] - a_[1] > 40 and tm[a_[1] + 3:b_[0] - 3, x1 - 2:x1 + 3].any(axis=1).mean() > .9]
    if len(dni) != 7: raise Nesedi(f"čakám 7 dní, našiel som {len(dni)}")
    return a, tm, zv, dni


CAS = r"(?<![\d.])([01]?\d|2[0-3])(?::|\.(?=\d\d(?!\s*\.)))([0-5]\d)(?!\d)"  # 19:00 aj 19.00, ale nie dátum 13.09.
def cas(m, i=1): return f"{int(m.group(i))}:{m.group(i + 1)}"
def hladko(t): return re.sub(r"\s+", " ", t).strip(" -–—,;|.") + ("." if re.search(r"\b(Narod|ost|presv)\.\s*$", t) else "")


def nazov(t):
    t = re.sub(r"^\W*csl\W*$", "(csl.)", hladko(t)); t = re.sub(r"^sv(ät[áaeé]|\.)\s*", "sv. ", t, flags=re.I); t = re.sub(r"\s*\+\s*", " + ", t).strip()
    if not t: return "sv. liturgia"
    if t[0] in "(+": return "sv. liturgia " + t
    return t if re.match(r"[A-ZÁČĎÉÍĽŇÓŠŤÚÝŽ]{2}", t) else t[0].lower() + t[1:]


def skrat(t, n=60):
    return t if len(t) <= n else t[:n - 1].rsplit(" ", 1)[0].rstrip(" ,") + "…"


def pravy(riadky):
    """Pravý stĺpec → [(čas, názov)]. Riadok bez času pokračuje v názve predošlej bohoslužby."""
    von = []
    for r in riadky:
        # Tesseract občas pridá na okraj osamotený znak; slovo musí mať aspoň 2 písmená (výnimka: spojky a „+“).
        m = re.match(r"^\W{0,2}(?:od\s+)?" + CAS + r"(?:\s*[-–—]\s*" + CAS + r")?(.*)$", r, re.I)
        if m: von.append([cas(m), m.group(5) + (f" (do {cas(m, 3)})" if m.group(3) else "")]); continue
        m = re.match(r"^(.*?\w.*?)\s+(?:od|o)\s+" + CAS + r"\W*$", r, re.I)
        if m: von.append([cas(m, 2), m.group(1), True]); continue
        if re.search(CAS, r): raise Nesedi("nerozumiem riadku s časom: " + r)
        if re.search(r"\w", r):
            if not von or len(von[-1]) > 2: raise Nesedi("text bez času v pravom stĺpci: " + r)
            von[-1][1] += " " + r
    return [(v[0], nazov(v[1])) for v in von]


MIESTA = [(r"Nov\w+ Mest", "Nové Mesto nad Váhom"), (r"Považsk\w+\s+Bystric", "Považská Bystrica")]
OSOBNE = re.compile(r"^\W{0,2}[+*]|za zdravie|ďakovn", re.I)


def stredny(riadky):
    """Jedna podbunka stredného stĺpca → [(čas, názov, miesto)] len ak je v nej čas; úmysly a svätci sa zahodia."""
    if not riadky or OSOBNE.search(riadky[0]) or not re.search(CAS, " ".join(riadky)): return []
    skupina = []
    for r in riadky:  # nový záznam začína časom na začiatku, alebo keď predošlý už svoj čas má
        if not skupina or re.match(r"^\W{0,2}(?:o\s+)?" + CAS, r, re.I) or (re.search(CAS, r) and re.search(CAS, skupina[-1])): skupina.append(r)
        else: skupina[-1] += " " + r
    von = []
    for t in skupina:
        m = re.search(CAS, t)
        if not m or OSOBNE.search(t): continue
        miesto = next((n for v, n in MIESTA if re.search(v, t, re.I)), None)
        if re.search(r"sobáš", t, re.I): n = "sobáš"
        elif miesto and re.search(r"liturgia", t, re.I): n = "zádušná sv. liturgia" if re.search("zádušn", t, re.I) else "sv. liturgia"
        else: n = nazov(re.sub(r"\s+(o|od)?\s*(hod\.?)?\s*$", "", hladko(re.sub(r"\b(?:od|o)?\s*" + CAS + r"(\s*hod\.?)?", " ", t, count=1, flags=re.I)), flags=re.I))
        von.append((cas(m), n, miesto))
    return von


def precitaj(cesta, prispevok):
    a, tm, (x0, x1, x2, x3), dni = tabulka(cesta); m = 5
    with ThreadPoolExecutor(4) as ex:
        def bunka(y0, y1, xa, xb, mierka=1.0):
            im = vyrez(a, y0 + m, y1 - m, xa + m, xb - m, mierka); return ex.submit(ocr, im) if im else None
        def cast(y0, y1, xa, xb, vyska): return ex.submit(riadky, a, y0 + m, y1 - m, xa + m, xb - m, vyska)
        prace = []
        for y0, y1 in dni:
            pod = skupiny(tm[y0:y1, x1 + 8:x2 - 8].mean(axis=1) > .85)
            hr = [y0] + [v for o, d in pod for v in (y0 + o, y0 + d)] + [y1]
            prace.append((bunka(y0, y1, x0, x1), cast(y0, y1, x2, x3, 52), cast(y0, y1, x2, x3, 36), [tuple(bunka(hr[i], hr[i + 1], x1, x2, k) for k in (1.0, 1.5, 0.8)) for i in range(0, len(hr), 2) if hr[i + 1] - hr[i] > 25]))
        v = lambda f: f.result() if f else []
        dni_txt = [(v(d), v(p1), v(p2), [tuple(v(s) for s in tri) for tri in st]) for d, p1, p2, st in prace]
    # Dátum: týždeň začína pondelkom; aspoň 5 zo 7 prečítaných dátumov musí sedieť.
    videne = [next(((int(q.group(1)), int(q.group(2))) for r in d for q in [re.search(r"(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?", r)] if q), None) for d, *_ in dni_txt]
    kandidati = [prispevok + timedelta(days=i) for i in range(-10, 40)]
    skore = lambda z: sum(((z + timedelta(days=i)).day, (z + timedelta(days=i)).month) == x for i, x in enumerate(videne))
    zac = max((k for k in kandidati if k.weekday() == 0), key=skore)
    if skore(zac) < 5: raise Nesedi(f"dátumy nesedia: {videne}")
    rows = []
    for i, (_, p1, p2, stred) in enumerate(dni_txt):
        den = zac + timedelta(days=i); hl = pravy(p1)
        c1, c2 = [sorted(re.findall(CAS, " ".join(p))) for p in (p1, p2)]
        if c1 != c2: raise Nesedi(f"{den}: dve čítania časov sa líšia: {p1} × {p2}")
        if p1 and not hl: raise Nesedi(f"{den}: v bunke je text, ale žiadny čas: {p1}")
        r = {t: [t, n, None] for t, n in hl}
        if len(r) != len(hl): raise Nesedi(f"{den}: ten istý čas dvakrát")
        zvysok = []
        udalosti = []
        for tri in stred:  # drobné písmo: čítame trikrát, platí, na čom sa zhodnú aspoň dve čítania
            u = [stredny(s) for s in tri]; kluc = [[(t, mi) for t, _, mi in x] for x in u]
            zhoda = next((i for i in range(3) if kluc.count(kluc[i]) >= 2), None)
            if zhoda is None: raise Nesedi(f"{den}: čítania stredného stĺpca sa líšia: {u}")
            udalosti += u[zhoda]
        for t, n, miesto in udalosti:
            if not miesto and t in r:
                if r[t][1] == "sv. liturgia": r[t][1] = n
            else: zvysok.append([t, n, miesto])
        for t, n, miesto in [*r.values(), *zvysok]:
            h, mi = map(int, t.split(":"))
            if not 5 <= h <= 23 or mi % 5: raise Nesedi(f"{den}: podozrivý čas {t}")
            rows.append({"date": den.isoformat(), "time": t, "what": skrat(n), **({"where": miesto} if miesto else {})})
    if sum(x["what"].startswith(("sv. liturgia", "liturgia")) for x in rows) < 2: raise Nesedi("v týždni sú menej než 2 liturgie")
    return sorted(rows, key=lambda x: (x["date"], int(x["time"].split(":")[0]), x["time"][-2:]))


if __name__ == "__main__":
    try:
        d = date.fromisoformat(sys.argv[1]); print(json.dumps([r for f in sys.argv[2:] for r in precitaj(f, d)], ensure_ascii=False, indent=1))
    except Nesedi as e:
        sys.exit(f"Program sa nepodarilo spoľahlivo prečítať: {e}")
