"""netkeiba の無料ページから、公開済みの重賞の出馬表（登録馬）と近5走を取り込み、シートに書き込む。
枠順・騎手が決まったら、もう一度動かすと新しい内容に置き換わる。 使い方: python live/entries.py"""
import datetime as dt
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "sheets" / "2026-12-20-asahihai.html"
CACHE = ROOT / "data" / "netkeiba" / "race"          # data/ は GitHub に上げない
DONE = {"202606050511", "202609050611"}               # 手で調べたシートがあるレース
DAYS = 10
PLACE = dict(zip((f"{i:02}" for i in range(1, 11)), "札幌 函館 福島 新潟 東京 中山 中京 京都 阪神 小倉".split()))
SCALE = {"I": "1", "II": "2", "III": "3"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    raw = urllib.request.urlopen(req, timeout=30).read()
    time.sleep(1)                                     # 続けて読みにいかない
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("euc-jp", "replace")


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<!--.*?-->|<[^>]+>", " ", s, flags=re.S))).strip()


def part(s, cls, tag="div"):
    m = re.search(rf'<{tag}[^>]*class="{cls}[^"]*"[^>]*>(.*?)</{tag}>', s, re.S)
    return m[1] if m else ""


def num(s, kind=float):
    try:
        return kind(s.replace(",", ""))
    except ValueError:
        return None


def result(rid):
    """過去のレース1つ分：ラップ、3着以内の馬番、馬番ごとの上がり順位と単勝"""
    f = CACHE / f"{rid}.json"
    if f.exists() and "name" in (old := json.loads(f.read_text(encoding="utf-8"))):
        return old
    s = get(f"https://db.netkeiba.com/race/{rid}")
    table = s[s.index("race_table_01"):]
    table = table[:table.index("</table>")]
    rows = re.findall(r"<tr.*?</tr>", table, re.S)
    head = [text(x).replace(" ", "") for x in re.findall(r"<th.*?</th>", rows[0], re.S)]
    col = {k: head.index(k) for k in ("着順", "馬番", "上り", "単勝")}
    data = []
    for r in rows[1:]:
        td = [text(x) for x in re.findall(r"<td.*?</td>", r, re.S)]
        assert len(td) == len(head), (rid, len(td), len(head))
        data.append([td[col[k]] for k in ("着順", "馬番", "上り", "単勝")])
    f3 = sorted(num(x[2]) for x in data if num(x[2]))
    lap = re.search(r"<th>ラップ</th>\s*<td[^>]*>(.*?)</td>", s, re.S)
    title = re.split(r"[|｜]", text(re.search(r"<title>(.*?)</title>", s, re.S)[1]))[0].strip()
    out = {"name": re.sub(r"\((J?G\w+|L|OP)\)$", "", title),
           "lap": [float(x) for x in text(lap[1]).split(" - ")] if lap else None,
           "top": [int(x[1]) for x in data if x[0] in ("1", "2", "3")],
           "by": {x[1]: [f3.index(num(x[2])) + 1 if num(x[2]) else 0, num(x[3])] for x in data}}
    CACHE.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def run(td):
    """近走1つ分。並びはシートの RUN と同じ"""
    rid = re.search(r'/race/(\w+)', part(td, "Data02"))[1]
    d, place = re.match(r"([\d.]+) ?(.*)", text(part(td, "Data01")).rsplit(" ", 1)[0]).groups()
    pos = text(part(td, "Num", "span"))
    icon = re.search(r'Icon_GradeType[^>]*>(.*?)</span>', td, re.S)
    cls = text(icon[1]) if icon else ""
    cls = re.sub(r"^(G|JpnG?|Jpn|JG)(I+)$", lambda m: m[1] + SCALE[m[2]], cls)
    name = text(re.sub(r"<span.*?</span>", "", part(td, "Data02"), flags=re.S))
    five = text(part(td, "Data05"))
    sf, dist = re.match(r"(芝|ダ|障)\D*(\d+)", five).groups()
    tm = re.search(r"\d:\d\d\.\d|\b\d\d\.\d", five)
    going = re.search(r"(良|稍重|稍|重|不良|不)$", five)
    going = {"稍": "稍重", "不": "不良"}.get(going[1], going[1]) if going else ""
    three = text(part(td, "Data03"))
    g = lambda p: (lambda m: int(m[1]) if m else None)(re.search(p, three))
    hd, no, pop = g(r"(\d+)頭"), g(r"(\d+)番"), g(r"(\d+)人")
    tail = re.sub(r"^.*?(頭|番|人)(?!.*(?:\d頭|\d番|\d人)) ?", "", three).split(" ")
    six = text(part(td, "Data06"))
    f3 = re.search(r"\((\d\d\.\d)\)", six)
    corner = re.match(r"[\d-]+(?= |$)", six)
    body = re.search(r"(\d{3})\(", six)
    seven = re.match(r"(.*?)\((-?[\d.]+)\)$", text(part(td, "Data07")).replace(" ", ""))
    jra = rid.isdigit() and rid[4:6] in PLACE
    res = result(rid) if jra else None
    if res:
        name = re.sub(r"^[2-4]歳(以上)?(?=新馬|未勝利)", "", res["name"])
    won = re.search(r"\(([1-3]勝)\)$|([1-3]勝)クラス$", name)
    if won:
        name, cls = re.sub(r"\([1-3]勝\)$", "", name), cls or won[1] or won[2]
    cls = cls or next((c for c in ("新馬", "未勝利") if c in name), "")
    mine = (res["by"].get(str(no)) if res else None) or [0, None]
    mark = "s" if sf == "障" else "nk" + rid if jra else "" if rid.isdigit() else "x"
    return [d.replace(".", "/"), place, name, cls, dist + sf, going, int(pos) if pos.isdigit() else pos or "－",
            hd, no, pop, tail[0], tail[-1], tm[0] if tm else "", body[1] if body else "",
            corner[0] if corner else "", float(f3[1]) if f3 else 0, mine[0], seven[1] if seven else "",
            seven[2].lstrip("-") if seven and seven[1] else "", res["lap"] if res and sf != "障" else None, mark,
            res["top"] if res else [], hd, mine[1]]


def race(rid, date, grade):
    a, b = (get(f"https://race.netkeiba.com/race/{p}.html?race_id={rid}") for p in ("shutuba", "shutuba_past"))
    one, two = text(part(a, "RaceData01")), text(part(a, "RaceData02"))
    past = {}
    for r in re.findall(r'<tr class="HorseList.*?</tr>', b, re.S):
        hid = re.search(r"/horse/(\w+)", r)
        if hid and 'class="Horse02"' in r:
            past[hid[1]] = [run(td) for td in re.findall(r'<td class="Past[ "].*?</td>', r, re.S) if "Data02" in td]
    horses = []
    for r in re.findall(r'<tr class="HorseList.*?</tr>', a, re.S):
        if 'class="HorseInfo"' not in r:
            continue
        hid = re.search(r"/horse/(\w+)", part(r, "HorseName", "span"))[1]
        jk = part(r, "Jockey", "td")
        t = re.search(r'title="([^"]+)"', jk)
        jk = t[1] if t else text(jk)
        waku = re.search(r'class="Waku(\d)', r)
        kg = re.search(r'class="Barei[^>]*>(.*?)</td>\s*<td[^>]*>(.*?)</td>', r, re.S)
        horses.append([num(text(part(r, "Umaban", "td")), int) or 0, int(waku[1]) if waku else 0,
                       text(part(r, "HorseName", "span")), text(kg[1]), text(kg[2]),
                       "未定" if set(jk) <= set("○◯") else jk, text(part(r, "Trainer", "td")).replace(" ", "・"), past[hid]])
    sf, dist = re.search(r"(芝|ダ|障)\D*(\d+)m", one).groups()
    print(rid, one, "|", two, "|", len(horses), "頭", file=sys.stderr)
    assert len(horses) == int(re.search(r"(\d+)頭", two)[1]), "頭数が合わない"
    return {"date": date.isoformat(), "v": rid[4:6], "vn": PLACE[rid[4:6]], "r": int(rid[10:]), "time": re.search(r"\d+:\d\d", one)[0],
            "name": re.match(r"(.*?)\(", text(part(a, "RaceName", "h1")) + "(")[1].strip(), "g": "G" + str(grade),
            "sf": sf, "m": int(dist), "turn": "左" if "左" in one else "右", "io": "外" if "外" in one else "内",
            "abc": (re.search(r"\b([A-D])\b", one) or [0, ""])[1], "cond": two.split(" 本賞金")[0],
            "fixed": all(h[0] for h in horses), "H": horses}


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    today, out = dt.date.today(), {}
    for i in range(DAYS + 1):
        day = today + dt.timedelta(i)
        s = get(f"https://race.netkeiba.com/top/race_list_sub.html?kaisai_date={day:%Y%m%d}")
        for li in re.findall(r'<li class="RaceList_DataItem.*?</li>', s, re.S):
            g = re.search(r"Icon_GradeType(1|2|3|10|11|12)\b", li)
            rid = re.search(r"race_id=(\d+)", li)
            if g and rid and rid[1] not in DONE:
                out["nk" + rid[1]] = race(rid[1], day, (int(g[1]) - 1) % 9 + 1)
    assert out, "重賞が1つも見つからない（ページの形が変わったかもしれない）"
    js = json.dumps({"at": f"{today:%Y/%m/%d}", "races": out}, ensure_ascii=False, separators=(",", ":"))
    page = SHEET.read_text(encoding="utf-8")
    new, n = re.subn(r"(?m)^const NK=.*$", lambda _: "const NK=" + js.replace("</", "<\\/") + ";", page)
    assert n == 1, "シートに const NK= の行がない"
    SHEET.write_text(new, encoding="utf-8", newline="\n")
    print("登録:", "、".join(f"{r['name']} {len(r['H'])}頭" for r in out.values()))


if __name__ == "__main__":
    main()
