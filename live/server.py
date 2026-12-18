"""整理シートに、当日の天気・風を毎分入れて自分のPCだけで表示する。

使い方: live\\ライブ開始.cmd をダブルクリック（止めるときは黒い画面を閉じる）
取得元: 天候・馬場状態 = JRA公式 / 風・雨・気温・予報 = 気象庁
オッズは先入観になるので入れない（2026-12-18 本人の決定）。
取ったデータは外に公開しない（127.0.0.1 だけで表示する）。
"""
import datetime as dt
import html
import json
import re
import sys
import threading
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHEET = HERE.parent / "sheets" / "2026-12-20-asahihai.html"
PORT = 8750
EVERY = 60
JST = dt.timezone(dt.timedelta(hours=9))

RACES = {
    "tur": {"start": "2026-12-19T15:45", "venue": "中山"},
    "afs": {"start": "2026-12-20T15:40", "venue": "阪神"},
}
# run = 直線を走る向き（北を0度として時計回り。国土地理院の航空写真から読み取った目安）
VENUES = {
    "中山": {"amedas": "45106", "point": "船橋", "km": 7.6,
            "office": "120000", "area": "120010", "areaName": "千葉県北西部", "run": 17},
    "阪神": {"amedas": "62051", "point": "豊中", "km": 6.9,
            "office": "280000", "area": "280010", "areaName": "兵庫県南部", "run": 289},
}
DIR16 = ["静穏", "北北東", "北東", "東北東", "東", "東南東", "南東", "南南東", "南",
         "南南西", "南西", "西南西", "西", "西北西", "北西", "北北西", "北"]

state = {"baba": {}, "wind": {}, "forecast": {}, "errors": {}, "checked": None}
lock = threading.Lock()
amedas_seen = None


def now():
    return dt.datetime.now(JST)


def stamp():
    return now().isoformat(timespec="seconds")


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def jra(path):
    raw = fetch("https://www.jra.go.jp" + path)
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("cp932", "replace")


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


# ---- 天候・馬場状態（JRA公式） ----
def do_baba():
    found = {}
    for path in ("/keiba/baba/", "/keiba/baba/index2.html", "/keiba/baba/index3.html"):
        p = jra(path)
        v = re.search(r"馬場情報（(.+?)競馬場）", p)
        if not v or v.group(1) not in VENUES:
            continue
        sky = re.search(r"天候：<strong>(.*?)</strong>", p)
        going = dict(re.findall(
            r'<h4>(芝|ダート)</h4></div>\s*<div class="content">\s*<p>(.*?)</p>', p))
        at = re.search(r"\d+月\d+日（[^）]*）[^<>（）]{0,20}現在", p)
        found[v.group(1)] = {"sky": clean(sky.group(1)) if sky else "",
                             "turf": clean(going.get("芝", "")), "dirt": clean(going.get("ダート", "")),
                             "at": at.group(0) if at else "", "checked": stamp()}
    if not found:
        raise RuntimeError("馬場情報のページを読めませんでした")
    state["baba"].update(found)


# ---- 風・雨・気温（気象庁アメダス。観測の更新は10分ごと） ----
def do_wind():
    global amedas_seen
    base = "https://www.jma.go.jp/bosai/amedas/data/"
    t = fetch(base + "latest_time.txt").decode().strip()
    if t != amedas_seen:
        key = dt.datetime.fromisoformat(t).strftime("%Y%m%d%H%M%S")
        data = json.loads(fetch(f"{base}map/{key}.json"))
        for name, v in VENUES.items():
            o = data.get(v["amedas"], {})

            def val(k):
                x = o.get(k)
                return x[0] if x and x[1] == 0 else None   # 0 = 正常な観測値
            d = val("windDirection")
            state["wind"][name] = {
                "speed": val("wind"), "dir": DIR16[d] if d is not None else None,
                "deg": d * 22.5 % 360 if d else None, "temp": val("temp"),
                "rain10": val("precipitation10m"), "rain1h": val("precipitation1h"),
                "point": v["point"], "km": v["km"], "run": v["run"], "observed": t}
        amedas_seen = t
    for w in state["wind"].values():
        w["checked"] = stamp()


# ---- 予報（気象庁。発表は1日3回ほど） ----
def do_forecast():
    for name, v in VENUES.items():
        d = json.loads(fetch(f"https://www.jma.go.jp/bosai/forecast/data/forecast/{v['office']}.json"))[0]
        days = {}
        s = d["timeSeries"][0]
        a = next(x for x in s["areas"] if x["area"]["code"] == v["area"])
        for t, w, wi in zip(s["timeDefines"], a["weathers"], a["winds"]):
            days[t[:10]] = {"sky": re.sub(r"\s+", "", w), "wind": re.sub(r"\s+", "", wi), "pops": []}
        s = d["timeSeries"][1]
        a = next(x for x in s["areas"] if x["area"]["code"] == v["area"])
        for t, p in zip(s["timeDefines"], a["pops"]):
            if t[:10] in days:
                days[t[:10]]["pops"].append([int(t[11:13]), p])
        state["forecast"][name] = {"days": days, "area": v["areaName"],
                                   "reported": d["reportDatetime"], "checked": stamp()}


JOBS = {"baba": do_baba, "wind": do_wind, "forecast": do_forecast}


def run_job(name):
    try:
        JOBS[name]()
        state["errors"].pop(name, None)
    except Exception as e:      # 1つ失敗しても、ほかの取得と前回の値は残す
        state["errors"][name] = {"msg": f"{type(e).__name__}: {e}", "at": stamp()}
        print(stamp(), name, "取得失敗", e, flush=True)


def cycle(pool):
    list(pool.map(run_job, JOBS))
    state["checked"] = stamp()


def loop():
    with ThreadPoolExecutor(len(JOBS)) as pool:
        while True:
            t = time.monotonic()
            cycle(pool)
            time.sleep(max(1, EVERY - (time.monotonic() - t)))


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/":
            body = SHEET.read_text(encoding="utf-8").replace(
                "</body>", '<script src="/live.js"></script>\n</body>')
            kind = "text/html"
        elif path == "/live.js":
            body, kind = (HERE / "live.js").read_text(encoding="utf-8"), "text/javascript"
        elif path == "/extra.json":     # netkeiba の有料情報の要約。data/ は GitHub に上げない
            f = HERE.parent / "data" / "netkeiba" / "info.json"
            body = f.read_text(encoding="utf-8") if f.exists() else "{}"
            kind = "application/json"
        elif path == "/live.json":
            body = json.dumps({**state, "now": stamp(), "races": RACES}, ensure_ascii=False)
            kind = "application/json"
        else:
            self.send_error(404)
            return
        raw = body.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=loop, daemon=True).start()
    print(f"http://127.0.0.1:{PORT}/ で表示中。止めるときはこの画面を閉じてください。", flush=True)
    srv.serve_forever()
