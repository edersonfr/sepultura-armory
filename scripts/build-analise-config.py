#!/usr/bin/env python3
"""
Gera src/data/analise/forever-config.json a partir das planilhas do bl4ut0
(WoW Forever - Role Performance Breakdown e Combat Log Analytics), exportadas
como texto (uma "## Sheet name: X" por aba, conteúdo em CSV).

Uso: python scripts/build-analise-config.py <RPB.txt> <CLA.txt>
Crédito: bl4ut0 (RPB/CLA para WoW Forever, baseado no CLA original de Sariva).
"""
import csv, io, json, re, sys, pathlib

def sheets(path):
    txt = pathlib.Path(path).read_text(encoding="utf-8")
    return {p.split("\n", 1)[0].strip(): p.split("\n", 1)[1] for p in txt.split("## Sheet name: ")[1:]}

ENTRY = re.compile(r"^(?P<name>.*?)\s*\[(?P<ids>[^\]]*)\](?P<rest>.*)$", re.S)

def parse_entry(cell):
    cell = " ".join(cell.split())
    m = ENTRY.match(cell)
    if not m:
        return None
    ids, lower = [], []
    for raw in m["ids"].split(","):
        raw = raw.strip()
        if not raw:
            continue
        star = raw.endswith("*")
        n = raw.rstrip("*")
        if n.isdigit():
            ids.append(int(n))
            if star:
                lower.append(int(n))
    if not ids:
        return None
    rest = m["rest"]
    raw = m["name"].strip()
    # separa anotações da planilha ("(uptime%)", "- excluded from activity", "needs version…")
    note = []
    name = raw
    for pat in (r"\s+-\s+(excluded from activity|needs [^\[]*)", r"\s*\((?:[^()]*(?:uptime|%|rank|doesn't|needs|by you)[^()]*)\)"):
        for mm in re.finditer(pat, name, re.I):
            note.append(mm.group(0).strip(" -()"))
        name = re.sub(pat, "", name, flags=re.I)
    e = {"name": name.strip(), "ids": ids}
    if note:
        e["note"] = "; ".join(note)
    if re.search(r"uptime", raw, re.I):
        e["uptime"] = True
    if re.search(r"excluded from activity", raw, re.I):
        e["excludeFromActivity"] = True
    if lower:
        e["lowerRankOnly"] = lower  # só conta como "grau menor" (máximo é o ideal)
    cd = re.search(r"--(\d+)--", rest)
    act = re.search(r"\+\+(\d+)\+\+", rest)
    ct = re.search(r"\{([\d.]+)\}", rest)
    aura = re.search(r"\{true\}", rest)
    if cd: e["cooldown"] = int(cd.group(1))
    if act: e["activeSeconds"] = int(act.group(1))
    if ct: e["castTime"] = float(ct.group(1))
    if aura: e["aura"] = True
    return e

def main(rpb_path, cla_path, out):
    rpb, cla = sheets(rpb_path), sheets(cla_path)
    rows = list(csv.reader(io.StringIO(rpb["configAll"])))
    header = rows[1]
    classes, groups = {}, {}
    for col, title in enumerate(header):
        title = " ".join(title.split())
        m = re.match(r"(singleTargetCasts|aoeCasts|classCooldowns) tracked (\w+)", title)
        g = re.match(r"(damageTaken|debuffs|trinketsAndRacials|engineering|otherCasts|absorbs) tracked", title)
        if not (m or g):
            continue
        entries = [parse_entry(r[col]) for r in rows[2:] if col < len(r) and r[col].strip()]
        entries = [e for e in entries if e]
        if m:
            kind = {"singleTargetCasts": "single", "aoeCasts": "aoe", "classCooldowns": "cooldowns"}[m.group(1)]
            classes.setdefault(m.group(2), {})[kind] = entries
        else:
            groups[g.group(1)] = entries

    # buffs de consumíveis (CLA → buffConsumables): IDs de aura
    brow = list(csv.reader(io.StringIO(cla["buffConsumables"])))
    head = brow[0]
    buffs = {}
    keymap = {"Flask": "flask", "Elixir": "elixir", "Alcohol": "alcohol", "Food Buff": "food"}
    for i, h in enumerate(head):
        vals = [r[i].strip() for r in brow[1:] if i < len(r) and r[i].strip()]
        if h in keymap:
            buffs[keymap[h]] = [int(v) for v in vals if v.isdigit()]
        elif h.startswith("Scrolls"):
            sc = []
            for v in vals:
                mm = re.match(r"(\d+)\s*\[(\w+)(\*?)\]", v)
                if mm:
                    sc.append({"id": int(mm.group(1)), "stat": mm.group(2), "lowerRank": bool(mm.group(3))})
            buffs["scrolls"] = sc

    data = {
        "_source": {
            "author": "bl4ut0",
            "basedOn": "Combat Log Analytics original de Sariva",
            "rpb": "https://docs.google.com/spreadsheets/d/1hlqYGoEOaKzWdQq9mKp5tKme9bjSc9HT_28Rm7vz5xY",
            "cla": "https://docs.google.com/spreadsheets/d/1iDJkYgGaau7koPjGZk4EITeSXjdKGllp-JW02IakNW8",
            "version": "0.9.5",
        },
        "classes": classes,
        "consumableCasts": groups.get("otherCasts", []),
        "engineering": groups.get("engineering", []),
        "trinketsAndRacials": groups.get("trinketsAndRacials", []),
        "avoidableDamage": groups.get("damageTaken", []),
        "avoidableDebuffs": groups.get("debuffs", []),
        "buffs": buffs,
    }
    pathlib.Path(out).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(out).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(out, {k: len(v) for k, v in classes.items()}, {k: len(v) for k, v in groups.items()}, {k: len(v) for k, v in buffs.items()})

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "src/data/analise/forever-config.json")
