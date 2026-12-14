#!/usr/bin/env python3
"""
Family Deck: a Christmas party game for the whole family.

    python3 server.py

Open http://localhost:8080/tv on the laptop (or the TV it is connected to).
Phones join over the home Wi-Fi by scanning the QR code on the TV.
Only the Python standard library is used (Python 3.8 or newer).
"""
import base64
import json
import mimetypes
import os
import queue
import random
import re
import socket
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
DATA = os.path.join(ROOT, "data")
MEDIA = os.path.join(DATA, "media")
CARDS_FILE = os.path.join(DATA, "cards.json")
EXAMPLES_FILE = os.path.join(ROOT, "examples", "cards.json")
PORT = int(os.environ.get("PORT", "8080"))
MAX_BODY = 60 * 1024 * 1024

KINDS = ("quote", "story", "tradition")
PACES = {"relaxed": 1.5, "normal": 1.0, "quick": 0.7}

# Points
WSI_RIGHT = 100        # right guess in Who Said It?
WSI_FOOLED = 50        # to the person it's about, for each wrong guess
CHARADES_HIT = 50      # to every member of the team, per item guessed
MYSTERY_RIGHT = 100    # for voting for the odd one out
MYSTERY_ESCAPE = 250   # to the odd one out if the group doesn't catch them

# Timers in seconds at "normal" pace
WSI_VOTE = 30
CHARADES_TURN = 60
MYSTERY_SPEAK = 25
MYSTERY_VOTE = 40

MIME_EXT = {
    "image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp",
    "image/heic": ".heic", "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/m4a": ".m4a",
    "audio/mpeg": ".mp3", "audio/mp3": ".mp3", "audio/wav": ".wav", "audio/x-wav": ".wav",
    "audio/ogg": ".ogg", "audio/webm": ".webm", "video/webm": ".webm", "audio/aac": ".aac",
    "video/mp4": ".mp4", "audio/3gpp": ".3gp", "video/3gpp": ".3gp", "audio/x-caf": ".caf",
    "video/quicktime": ".mov",
}
MEDIA_EXT = set(MIME_EXT.values()) | {".jpeg"}
MEDIA_NAME = re.compile(r"^[a-f0-9]{16}\.[a-z0-9]{2,5}$")
PID_RE = re.compile(r"^[a-z0-9]{6,24}$")

for ext, mime in ((".m4a", "audio/mp4"), (".webm", "audio/webm"), (".js", "text/javascript"),
                  (".heic", "image/heic"), (".caf", "audio/x-caf"), (".3gp", "video/3gpp"),
                  (".aac", "audio/aac"), (".ogg", "audio/ogg"), (".svg", "image/svg+xml")):
    mimetypes.add_type(mime, ext)

lock = threading.RLock()
subs = []
cards = []
G = {
    "lang": "en", "pace": "normal", "players": {}, "order": [], "phase": "lobby",
    "round": None, "mix": False, "n": 0, "used": set(), "teamScores": [0, 0],
    "chTurn": 0, "chIdx": [0, 0], "notice": None, "lastGame": None, "showScores": False,
}


def now_ms():
    return int(time.time() * 1000)


def norm(s):
    return (s or "").strip().lower()


def secs(base):
    return int(base * PACES.get(G["pace"], 1.0) * 1000)


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


JOIN_URL = "http://%s:%d/" % (lan_ip(), PORT)


# ---------------------------------------------------------------- cards

def clean_str(v, n):
    return v.strip()[:n] if isinstance(v, str) else ""


def clean_media(name):
    name = clean_str(name, 40)
    if name and MEDIA_NAME.match(name) and os.path.isfile(os.path.join(MEDIA, name)):
        return name
    return ""


def clean_card(d, base=None):
    c = dict(base or {})
    if "kind" in d:
        c["kind"] = d["kind"] if d.get("kind") in KINDS else "story"
    for key, n in (("title", 90), ("text", 320), ("who", 40), ("story", 1500), ("addedBy", 40)):
        if key in d:
            c[key] = clean_str(d.get(key), n)
    for key in ("photo", "audio"):
        if key in d:
            c[key] = clean_media(d.get(key))
    c.setdefault("id", uuid.uuid4().hex[:10])
    c.setdefault("kind", "story")
    c.setdefault("created", now_ms())
    return c


def save_cards():
    tmp = CARDS_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cards, f, ensure_ascii=False, indent=2)
    os.replace(tmp, CARDS_FILE)


def load_cards():
    global cards
    os.makedirs(MEDIA, exist_ok=True)
    if not os.path.exists(CARDS_FILE):
        with open(EXAMPLES_FILE, encoding="utf-8") as f:
            cards = [dict(clean_card(c), example=True) for c in json.load(f)]
        save_cards()
        return
    with open(CARDS_FILE, encoding="utf-8") as f:
        cards = json.load(f)


def find_card(cid):
    return next((c for c in cards if c.get("id") == cid), None)


def save_media(data, ext):
    name = uuid.uuid4().hex[:16] + ext
    with open(os.path.join(MEDIA, name), "wb") as f:
        f.write(data)
    return name


def ext_for(mime, filename=""):
    mime = (mime or "").split(";")[0].strip().lower()
    if mime in MIME_EXT:
        return MIME_EXT[mime]
    ext = os.path.splitext(filename or "")[1].lower()
    if ext in MEDIA_EXT:
        return ".jpg" if ext == ".jpeg" else ext
    return None


DATA_URL = re.compile(r"^data:([^;,]+)(?:;[^;,]*)*;base64,(.*)$", re.S)


def media_from_data_url(s):
    if not isinstance(s, str):
        return ""
    m = DATA_URL.match(s)
    if not m:
        return ""
    ext = ext_for(m.group(1))
    if not ext:
        return ""
    try:
        return save_media(base64.b64decode(m.group(2)), ext)
    except (ValueError, OSError):
        return ""


def media_to_data_url(name):
    path = os.path.join(MEDIA, name or "")
    if not name or not os.path.isfile(path):
        return None
    mime = mimetypes.guess_type(path)[0] or "application/octet-stream"
    with open(path, "rb") as f:
        return "data:%s;base64,%s" % (mime, base64.b64encode(f.read()).decode())


def card_key(c):
    return (norm(c.get("title")), norm(c.get("text")), norm(c.get("who")))


def cards_add(d):
    d = {k: v for k, v in d.items() if k not in ("id", "example", "created")}
    c = clean_card(d)
    if not (c.get("title") or c.get("text")):
        return {"error": "needText"}
    cards.append(c)
    save_cards()
    return {"ok": True, "card": c}


def cards_update(d):
    c = find_card(d.get("id"))
    if not c:
        return {"error": "notFound"}
    fields = {k: v for k, v in d.items() if k in ("kind", "title", "text", "who", "story", "photo", "audio")}
    new = clean_card(fields, base=c)
    if not (new.get("title") or new.get("text")):
        return {"error": "needText"}
    new.pop("example", None)
    cards[cards.index(c)] = new
    save_cards()
    return {"ok": True, "card": new}


def drop_media(names):
    used = {c.get(k) for c in cards for k in ("photo", "audio")}
    for n in names:
        if n and n not in used and MEDIA_NAME.match(n):
            try:
                os.remove(os.path.join(MEDIA, n))
            except OSError:
                pass


def cards_delete(d):
    c = find_card(d.get("id"))
    if not c:
        return {"error": "notFound"}
    cards.remove(c)
    save_cards()
    drop_media([c.get("photo"), c.get("audio")])
    return {"ok": True}


def cards_remove_examples(_d):
    gone = [c for c in cards if c.get("example")]
    cards[:] = [c for c in cards if not c.get("example")]
    save_cards()
    drop_media([c.get(k) for c in gone for k in ("photo", "audio")])
    return {"ok": True, "removed": len(gone)}


def cards_import(d):
    items = d.get("cards")
    if not isinstance(items, list):
        return {"error": "badPack"}
    have = {card_key(c) for c in cards}
    added = 0
    for item in items[:500]:
        if not isinstance(item, dict):
            continue
        fields = {k: item.get(k) for k in ("kind", "title", "text", "who", "story", "addedBy")}
        if card_key(fields) in have or not (clean_str(fields["title"], 90) or clean_str(fields["text"], 320)):
            continue
        fields["photo"] = media_from_data_url(item.get("photoData"))
        fields["audio"] = media_from_data_url(item.get("audioData"))
        c = clean_card(fields)
        cards.append(c)
        have.add(card_key(c))
        added += 1
    save_cards()
    return {"ok": True, "added": added}


def cards_export():
    out = []
    for c in cards:
        item = {k: c.get(k, "") for k in ("kind", "title", "text", "who", "story", "addedBy")}
        if c.get("photo"):
            item["photoData"] = media_to_data_url(c["photo"])
        if c.get("audio"):
            item["audioData"] = media_to_data_url(c["audio"])
        out.append(item)
    return {"app": "family-deck", "version": 1, "cards": out}


# ---------------------------------------------------------------- players

def online_ids():
    return {s.pid for s in subs if s.kind == "player" and s.pid in G["players"]}


def online_players():
    ids = online_ids()
    return [G["players"][p] for p in G["order"] if p in ids]


def player_by_name(name):
    return next((p for p in G["players"].values() if norm(p["name"]) == norm(name)), None)


def people():
    seen = {}
    for pid in G["order"]:
        n = G["players"][pid]["name"]
        seen.setdefault(norm(n), n)
    for c in cards:
        if c.get("who"):
            seen.setdefault(norm(c["who"]), c["who"].strip())
    return list(seen.values())


def team_of(team, only_online=True):
    ids = online_ids()
    return [G["players"][p] for p in G["order"]
            if G["players"][p]["team"] == team and (not only_online or p in ids)]


def join(d):
    pid = d.get("pid") or ""
    if not PID_RE.match(pid):
        return {"error": "badRequest"}
    name = clean_str(d.get("name"), 24)
    if not name:
        return {"error": "needName"}
    avatar = clean_str(d.get("avatar"), 12) or "🎅"
    twin = player_by_name(name)
    score, team = 0, None
    if twin and twin["id"] != pid:
        if twin["id"] in online_ids():
            return {"error": "nameTaken"}
        # Same person on a new phone (or a cleared browser): take over their score and team.
        score, team = twin["score"], twin["team"]
        del G["players"][twin["id"]]
        G["order"].remove(twin["id"])
    p = G["players"].get(pid)
    if p:
        p["name"], p["avatar"] = name, avatar
    else:
        if team is None:
            team = 0 if len(team_of(0, False)) <= len(team_of(1, False)) else 1
        G["players"][pid] = {"id": pid, "name": name, "avatar": avatar, "team": team, "score": score}
        G["order"].append(pid)
    return {"ok": True}


def award(pid, pts, r):
    if pid in G["players"]:
        G["players"][pid]["score"] += pts
        r["gains"][pid] = r["gains"].get(pid, 0) + pts


# ---------------------------------------------------------------- games

def pool_wsi():
    return [c for c in cards if c.get("who") and (c.get("text") or c.get("title") or c.get("photo") or c.get("audio"))]


def pool_titled():
    return [c for c in cards if c.get("title")]


def eligibility():
    online = len(online_players())
    wsi, titled = len(pool_wsi()), len(pool_titled())

    def res(count, need_players, need_cards, extra=None):
        if online < need_players:
            return {"ok": False, "cards": count, "why": "needPlayers", "n": need_players}
        if count < need_cards:
            return {"ok": False, "cards": count, "why": "needCards", "n": need_cards}
        if extra:
            return {"ok": False, "cards": count, "why": extra, "n": 0}
        return {"ok": True, "cards": count}

    return {
        "wsi": res(wsi, 1, 1, "needPeople" if len(people()) < 2 else None),
        "charades": res(titled + len(people()), 2, 1),
        "mystery": res(titled, 3, 2),
    }


def pick(pool):
    fresh = [c for c in pool if c["id"] not in G["used"]]
    if not fresh:
        for c in pool:
            G["used"].discard(c["id"])
        fresh = list(pool)
    c = random.choice(fresh)
    G["used"].add(c["id"])
    return c


def go_lobby():
    G["phase"], G["round"], G["mix"] = "lobby", None, False


def set_notice(key, n=0):
    G["notice"] = {"key": key, "n": n, "at": now_ms()}


def start_game(game):
    el = eligibility()
    if game == "mix":
        options = [g for g in ("wsi", "charades", "mystery") if el[g]["ok"]]
        if not options:
            return ("nothingPlayable", 0)
        if len(options) > 1 and G["lastGame"] in options:
            options.remove(G["lastGame"])
        game = random.choice(options)
    if game not in el:
        return ("badRequest", 0)
    if not el[game]["ok"]:
        return (el[game]["why"], el[game]["n"])
    G["n"] += 1
    G["phase"], G["lastGame"], G["notice"], G["showScores"] = "game", game, None, False
    {"wsi": start_wsi, "charades": start_charades, "mystery": start_mystery}[game]()
    return None


def next_round():
    r = G["round"]
    err = start_game("mix" if G["mix"] else (r["game"] if r else "mix"))
    if err:
        go_lobby()
        set_notice(*err)


# Who Said It? -------------------------------------------------------

def start_wsi():
    card = pick(pool_wsi())
    who = card["who"].strip()
    others = [n for n in people() if norm(n) != norm(who)]
    random.shuffle(others)
    options = others[:3] + [who]
    random.shuffle(options)
    G["round"] = {"game": "wsi", "step": "vote", "card": card, "options": options,
                  "votes": {}, "gains": {}, "endsAt": now_ms() + secs(WSI_VOTE)}


def wsi_voters(r):
    return [p for p in online_players() if norm(p["name"]) != norm(r["card"]["who"])]


def wsi_vote(pid, choice):
    r = G["round"]
    if r["step"] != "vote" or choice not in r["options"]:
        return
    if norm(G["players"][pid]["name"]) == norm(r["card"]["who"]):
        return
    r["votes"][pid] = choice
    if all(p["id"] in r["votes"] for p in wsi_voters(r)):
        wsi_reveal()


def wsi_reveal():
    r = G["round"]
    r["step"], r["endsAt"] = "reveal", None
    wrong = 0
    for pid, choice in r["votes"].items():
        if norm(choice) == norm(r["card"]["who"]):
            award(pid, WSI_RIGHT, r)
        else:
            wrong += 1
    subject = player_by_name(r["card"]["who"])
    if subject and wrong:
        award(subject["id"], WSI_FOOLED * wrong, r)


# Family Charades ----------------------------------------------------

def ensure_teams():
    if not team_of(0) or not team_of(1):
        for i, p in enumerate(online_players()):
            p["team"] = i % 2


def charade_items():
    items = [{"id": c["id"], "kind": c.get("kind", "story"), "title": c["title"], "story": c.get("story", ""),
              "who": c.get("who", ""), "photo": c.get("photo", "")} for c in pool_titled()]
    for n in people():
        items.append({"id": "person:" + norm(n), "kind": "person", "title": n, "story": "", "who": n, "photo": ""})
    fresh = [i for i in items if i["id"] not in G["used"]]
    stale = [i for i in items if i["id"] in G["used"]]
    random.shuffle(fresh)
    random.shuffle(stale)
    return fresh + stale


def start_charades():
    ensure_teams()
    team = G["chTurn"] % 2
    members = team_of(team)
    actor = members[G["chIdx"][team] % len(members)]
    G["chIdx"][team] += 1
    G["chTurn"] += 1
    G["round"] = {"game": "charades", "step": "ready", "team": team, "actor": actor["id"],
                  "mode": random.choice(["act", "draw"]), "queue": charade_items(), "current": None,
                  "done": [], "strokes": [], "gains": {}, "endsAt": None}


def ch_next_item(r):
    r["strokes"] = []
    if r["queue"]:
        r["current"] = r["queue"].pop(0)
        G["used"].add(r["current"]["id"])
    else:
        r["current"] = None
        ch_end(r)


def ch_go():
    r = G["round"]
    r["step"], r["endsAt"] = "play", now_ms() + secs(CHARADES_TURN)
    ch_next_item(r)


def ch_mark(ok):
    r = G["round"]
    if r["step"] != "play" or not r["current"]:
        return
    r["done"].append(dict(r["current"], ok=ok))
    if ok:
        G["teamScores"][r["team"]] += 1
        for p in team_of(r["team"], only_online=False):
            award(p["id"], CHARADES_HIT, r)
    ch_next_item(r)


def ch_end(r):
    if r.get("current"):
        r["done"].append(dict(r["current"], ok=False))
        r["current"] = None
    r["step"], r["endsAt"], r["strokes"] = "recap", None, []


def ch_draw(d):
    r = G["round"]
    if not r or r["game"] != "charades" or r["step"] != "play" or r["actor"] != d.get("pid"):
        return
    if d.get("clear"):
        r["strokes"] = []
        broadcast_tv("draw", {"clear": True})
        return
    seg = d.get("seg") or {}
    sid, pts, color = seg.get("id"), seg.get("p"), seg.get("c")
    if not isinstance(sid, str) or not isinstance(pts, list) or len(pts) > 2000:
        return
    try:
        pts = [round(min(1.0, max(0.0, float(x))), 4) for x in pts]
    except (TypeError, ValueError):
        return
    if not isinstance(color, str) or not re.match(r"^#[0-9a-fA-F]{6}$", color):
        color = "#1d1d1b"
    if sum(len(s["p"]) for s in r["strokes"]) > 60000:
        return
    stroke = next((s for s in reversed(r["strokes"][-5:]) if s["id"] == sid), None)
    if stroke:
        stroke["p"].extend(pts)
    else:
        r["strokes"].append({"id": sid[:16], "c": color, "p": pts})
    broadcast_tv("draw", {"id": sid[:16], "c": color, "p": pts})


# Mystery Memory -----------------------------------------------------

def start_mystery():
    pool = pool_titled()
    real = pick(pool)
    rest = [c for c in pool if c["id"] != real["id"]]
    same = [c for c in rest if c.get("kind") == real.get("kind")]
    fake = random.choice(same or rest)
    G["used"].add(fake["id"])
    order = [p["id"] for p in online_players()]
    random.shuffle(order)
    odd = random.choice(order)
    if order[0] == odd:
        order.append(order.pop(0))
    G["round"] = {"game": "mystery", "step": "cards", "real": real, "fake": fake, "odd": odd,
                  "order": order, "ready": [], "speaker": 0, "lap": 1, "votes": {}, "gains": {},
                  "tally": {}, "caught": False, "endsAt": None}


def my_ready(pid):
    r = G["round"]
    if r["step"] != "cards" or pid not in r["order"] or pid in r["ready"]:
        return
    r["ready"].append(pid)
    ids = online_ids()
    if all(p in r["ready"] for p in r["order"] if p in ids):
        my_describe()


def my_describe():
    r = G["round"]
    r["step"], r["speaker"], r["endsAt"] = "describe", 0, now_ms() + secs(MYSTERY_SPEAK)


def my_next_speaker():
    r = G["round"]
    r["speaker"] += 1
    if r["speaker"] >= len(r["order"]):
        r["step"], r["votes"], r["endsAt"] = "vote", {}, now_ms() + secs(MYSTERY_VOTE)
    else:
        r["endsAt"] = now_ms() + secs(MYSTERY_SPEAK)


def my_cast(pid, target):
    r = G["round"]
    if r["step"] != "vote" or pid not in r["order"] or target not in r["order"] or target == pid:
        return
    r["votes"][pid] = target
    ids = online_ids()
    if all(p in r["votes"] for p in r["order"] if p in ids):
        my_reveal()


def my_reveal():
    r = G["round"]
    tally = {}
    for target in r["votes"].values():
        tally[target] = tally.get(target, 0) + 1
    top = max(tally.values()) if tally else 0
    leaders = [p for p, n in tally.items() if n == top]
    caught = top > 0 and leaders == [r["odd"]]
    for voter, target in r["votes"].items():
        if target == r["odd"]:
            award(voter, MYSTERY_RIGHT, r)
    if not caught:
        award(r["odd"], MYSTERY_ESCAPE, r)
    r.update(step="reveal", tally=tally, caught=caught, endsAt=None)


# ---------------------------------------------------------------- actions

def on_timeout(r):
    g, s = r["game"], r["step"]
    if g == "wsi" and s == "vote":
        wsi_reveal()
    elif g == "charades" and s == "play":
        ch_end(r)
    elif g == "mystery" and s == "describe":
        my_next_speaker()
    elif g == "mystery" and s == "vote":
        my_reveal()


def host_next():
    r = G["round"]
    G["showScores"] = False
    if not r:
        return
    g, s = r["game"], r["step"]
    if g == "wsi":
        wsi_reveal() if s == "vote" else next_round()
    elif g == "charades":
        {"ready": ch_go, "play": lambda: ch_end(r), "recap": next_round}[s]()
    elif g == "mystery":
        {"cards": my_describe, "describe": my_next_speaker, "vote": my_reveal, "reveal": next_round}[s]()


def host_action(d):
    a, r = d.get("action"), G["round"]
    if a == "start":
        G["mix"] = d.get("game") == "mix"
        err = start_game(d.get("game"))
        if err:
            G["mix"] = False
            set_notice(*err)
    elif a == "next":
        host_next()
    elif a == "skip" and r and r["game"] == "wsi" and r["step"] == "vote":
        start_wsi()
    elif a == "lap" and r and r["game"] == "mystery" and r["step"] == "vote":
        r["lap"] += 1
        my_describe()
    elif a == "mode" and r and r["game"] == "charades" and d.get("mode") in ("act", "draw"):
        r["mode"], r["strokes"] = d["mode"], []
    elif a == "menu":
        go_lobby()
        G["showScores"] = False
    elif a == "scores":
        G["showScores"] = not G["showScores"]
    elif a == "lang" and d.get("lang") in ("en", "es"):
        G["lang"] = d["lang"]
    elif a == "pace" and d.get("pace") in PACES:
        G["pace"] = d["pace"]
    elif a == "shuffle":
        ids = online_ids()
        for group in ([p for p in G["players"].values() if p["id"] in ids],
                      [p for p in G["players"].values() if p["id"] not in ids]):
            random.shuffle(group)
            for i, p in enumerate(group):
                p["team"] = i % 2
    elif a == "team" and d.get("pid") in G["players"]:
        p = G["players"][d["pid"]]
        p["team"] = 1 - p["team"]
    elif a == "remove" and d.get("pid") in G["players"]:
        del G["players"][d["pid"]]
        G["order"].remove(d["pid"])
    elif a == "resetScores":
        for p in G["players"].values():
            p["score"] = 0
        G["teamScores"] = [0, 0]
    return {"ok": True}


def player_action(d):
    a, pid, r = d.get("action"), d.get("pid"), G["round"]
    if a == "join":
        return join(d)
    if pid not in G["players"]:
        return {"error": "notJoined"}
    if not r or G["phase"] != "game":
        return {"ok": True}
    g = r["game"]
    if a == "vote" and g == "wsi":
        wsi_vote(pid, d.get("choice"))
    elif a == "vote" and g == "mystery":
        my_cast(pid, d.get("choice"))
    elif a == "ready" and g == "mystery":
        my_ready(pid)
    elif g == "charades" and r["actor"] == pid:
        if a == "chStart" and r["step"] == "ready":
            ch_go()
        elif a == "chMode" and d.get("mode") in ("act", "draw"):
            r["mode"], r["strokes"] = d["mode"], []
        elif a in ("got", "pass"):
            ch_mark(a == "got")
    return {"ok": True}


# ---------------------------------------------------------------- views

def card_pub(c, full=True):
    v = {k: c.get(k, "") for k in ("kind", "title", "text", "photo", "audio")}
    if full:
        v["who"], v["story"] = c.get("who", ""), c.get("story", "")
    return v


def round_view(r):
    if not r:
        return None
    v = {"game": r["game"], "step": r["step"], "endsAt": r.get("endsAt"), "gains": r.get("gains", {})}
    g, s = r["game"], r["step"]
    if g == "wsi":
        v.update(card=card_pub(r["card"], full=(s == "reveal")), options=r["options"], voted=list(r["votes"]))
        if s == "reveal":
            v["votes"] = r["votes"]
    elif g == "charades":
        v.update(team=r["team"], actor=r["actor"], mode=r["mode"],
                 turnScore=sum(1 for i in r["done"] if i["ok"]), doneCount=len(r["done"]))
        if s == "play":
            v["strokes"] = r["strokes"]
            v["itemKey"] = r["current"]["id"] if r["current"] else ""
        if s == "recap":
            v["done"] = r["done"]
    elif g == "mystery":
        v.update(order=r["order"], ready=r["ready"], speaker=r["speaker"], lap=r["lap"], voted=list(r["votes"]))
        if s == "reveal":
            v.update(odd=r["odd"], real=card_pub(r["real"]), fake=card_pub(r["fake"]),
                     votes=r["votes"], tally=r["tally"], caught=r["caught"])
    return v


def public_view(online):
    return {
        "now": now_ms(), "lang": G["lang"], "pace": G["pace"], "phase": G["phase"], "mix": G["mix"],
        "n": G["n"], "notice": G["notice"], "joinUrl": JOIN_URL, "showScores": G["showScores"],
        "teamScores": G["teamScores"], "cardCount": len(cards),
        "examples": sum(1 for c in cards if c.get("example")),
        "players": [dict(G["players"][p], online=p in online) for p in G["order"]],
        "games": eligibility(), "round": round_view(G["round"]) if G["phase"] == "game" else None,
    }


def private_view(pid):
    p = G["players"].get(pid)
    if not p:
        return {"joined": False}
    me = {"joined": True, "id": pid, "name": p["name"], "avatar": p["avatar"], "team": p["team"], "score": p["score"]}
    r = G["round"]
    if not r or G["phase"] != "game":
        return me
    me["gain"] = r.get("gains", {}).get(pid, 0)
    if r["game"] == "wsi":
        me["vote"] = r["votes"].get(pid)
        me["isSubject"] = norm(p["name"]) == norm(r["card"]["who"])
    elif r["game"] == "charades":
        me["isActor"] = r["actor"] == pid
        if me["isActor"] and r["current"]:
            cur = r["current"]
            me["item"] = {k: cur.get(k, "") for k in ("id", "kind", "title", "photo")}
    elif r["game"] == "mystery" and pid in r["order"]:
        card = r["fake"] if pid == r["odd"] else r["real"]
        me["card"] = {k: card.get(k, "") for k in ("title", "text", "photo")}
        me["ready"] = pid in r["ready"]
        me["vote"] = r["votes"].get(pid)
        if r["step"] == "reveal":
            me["isOdd"] = pid == r["odd"]
    return me


class Sub:
    def __init__(self, kind, pid):
        self.kind, self.pid, self.q = kind, pid, queue.Queue()


def broadcast():
    online = online_ids()
    base = public_view(online)
    for s in subs:
        v = dict(base, me=private_view(s.pid) if s.kind == "player" else None)
        s.q.put("data: " + json.dumps(v, ensure_ascii=False) + "\n\n")


def broadcast_tv(event, data):
    msg = "event: %s\ndata: %s\n\n" % (event, json.dumps(data))
    for s in subs:
        if s.kind == "tv":
            s.q.put(msg)


def ticker():
    while True:
        time.sleep(0.25)
        with lock:
            r = G["round"]
            if G["phase"] != "game" or not r or not r.get("endsAt") or now_ms() < r["endsAt"]:
                continue
            r["endsAt"] = None
            on_timeout(r)
            broadcast()


# ---------------------------------------------------------------- http

PAGES = {"/": "play.html", "/tv": "tv.html", "/add": "add.html", "/cards": "cards.html"}


class Handler(BaseHTTPRequestHandler):
    server_version = "FamilyDeck/1.0"

    def log_message(self, fmt, *args):
        pass

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def serve_file(self, path, download=None):
        if not os.path.isfile(path):
            return self.send_error(404)
        size = os.path.getsize(path)
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype.endswith("javascript"):
            ctype += "; charset=utf-8"
        start, end, code = 0, size - 1, 200
        m = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range") or "")
        if m and size:
            if m.group(1):
                start = int(m.group(1))
                end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
            elif m.group(2):
                start = max(0, size - int(m.group(2)))
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % size)
                self.end_headers()
                return
            code = 206
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        if code == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.end_headers()
        with open(path, "rb") as f:
            f.seek(start)
            left = end - start + 1
            while left > 0:
                chunk = f.read(min(65536, left))
                if not chunk:
                    break
                self.wfile.write(chunk)
                left -= len(chunk)

    def events(self, qs):
        kind = "tv" if qs.get("kind", [""])[0] == "tv" else "player"
        pid = qs.get("pid", [None])[0]
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        sub = Sub(kind, pid)
        with lock:
            subs.append(sub)
            broadcast()
        try:
            self.wfile.write(b"retry: 1500\n\n")
            self.wfile.flush()
            while True:
                try:
                    msg = sub.q.get(timeout=15)
                except queue.Empty:
                    msg = ": ping\n\n"
                self.wfile.write(msg.encode())
                self.wfile.flush()
        except OSError:
            pass
        finally:
            with lock:
                subs.remove(sub)
                broadcast()

    def do_GET(self):
        url = urlparse(self.path)
        path, qs = url.path, parse_qs(url.query)
        if path == "/events":
            return self.events(qs)
        if path == "/api/ping":
            return self.send_json({"app": "family-deck"})
        if path == "/api/cards":
            with lock:
                return self.send_json({"cards": cards, "people": people()})
        if path == "/api/export":
            with lock:
                pack = cards_export()
            body = json.dumps(pack, ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="family-deck-cards.json"')
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if path.startswith("/media/"):
            name = path[len("/media/"):]
            if not MEDIA_NAME.match(name):
                return self.send_error(404)
            return self.serve_file(os.path.join(MEDIA, name))
        rel = PAGES.get(path, path.lstrip("/"))
        full = os.path.normpath(os.path.join(PUBLIC, rel))
        if not full.startswith(PUBLIC + os.sep):
            return self.send_error(404)
        return self.serve_file(full)

    def do_POST(self):
        url = urlparse(self.path)
        path = url.path
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if length < 0 or length > MAX_BODY:
            return self.send_json({"error": "tooBig"}, 413)
        body = self.rfile.read(length) if length else b""
        if path == "/api/upload":
            ext = ext_for(self.headers.get("Content-Type"), parse_qs(url.query).get("name", [""])[0])
            if not ext or not body:
                return self.send_json({"error": "badFile"}, 400)
            return self.send_json({"ok": True, "file": save_media(body, ext)})
        try:
            d = json.loads(body.decode("utf-8") or "{}")
            if not isinstance(d, dict):
                raise ValueError
        except ValueError:
            return self.send_json({"error": "badRequest"}, 400)
        routes = {
            "/api/player": player_action, "/api/host": host_action,
            "/api/cards/add": cards_add, "/api/cards/update": cards_update,
            "/api/cards/delete": cards_delete, "/api/cards/import": cards_import,
            "/api/cards/remove-examples": cards_remove_examples,
        }
        fn = routes.get(path)
        if not fn:
            return self.send_json({"error": "notFound"}, 404)
        with lock:
            if path == "/api/player" and d.get("action") == "draw":
                ch_draw(d)
                res = {"ok": True}
            else:
                res = fn(d) or {"ok": True}
                broadcast()
        self.send_json(res)


def main():
    load_cards()
    threading.Thread(target=ticker, daemon=True).start()
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    server.daemon_threads = True
    print("\n  🎄 Family Deck is running\n")
    print("  TV / laptop:   http://localhost:%d/tv" % PORT)
    print("  Phones join:   %s" % JOIN_URL)
    print("  Add cards:     %sadd" % JOIN_URL)
    print("  Manage cards:  http://localhost:%d/cards\n" % PORT)
    print("  Press Ctrl+C to stop.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Bye! Merry Christmas 🎅\n")


if __name__ == "__main__":
    main()
