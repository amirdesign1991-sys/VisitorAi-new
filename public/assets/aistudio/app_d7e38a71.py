"""VISITOR AI server: ASGI + SQLite. Run: uvicorn app:app"""
import asyncio, hashlib, hmac, json, os, re, secrets, sqlite3, sys, threading, time, urllib.parse, urllib.request
from pathlib import Path

DEV = os.getenv("DEV") == "1"
ROOT = Path(__file__).parent
QUOTA = [60, 120, 250, 100000]          # analyzed leads per month, by plan
DAILY_AI = 100                          # hard cap on AI calls per org per day
MAX_RECORDS = 5000
LOCK = threading.RLock()
DB = sqlite3.connect(os.getenv("DB_PATH", str(ROOT / "visitor.db")), check_same_thread=False, isolation_level=None)
DB.executescript("""
PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS orgs(id INTEGER PRIMARY KEY, phone TEXT UNIQUE NOT NULL, plan INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS otp(phone TEXT PRIMARY KEY, hash TEXT, expires REAL, tries INTEGER);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, org INTEGER, expires REAL);
CREATE TABLE IF NOT EXISTS records(org INTEGER, id TEXT, body TEXT, PRIMARY KEY(org,id));
CREATE TABLE IF NOT EXISTS usage(org INTEGER, month TEXT, lead TEXT, PRIMARY KEY(org,month,lead));
CREATE TABLE IF NOT EXISTS hits(k TEXT, at REAL);
CREATE TABLE IF NOT EXISTS sent(org INTEGER, phone TEXT, day TEXT, PRIMARY KEY(org,phone));
CREATE TABLE IF NOT EXISTS suppress(org INTEGER, phone TEXT, PRIMARY KEY(org,phone));
CREATE INDEX IF NOT EXISTS hits_k ON hits(k,at);
""")

class Err(Exception):
    def __init__(self, status, code): self.status, self.code = status, code

def q(sql, *a):
    with LOCK: return DB.execute(sql, a).fetchall()

def h(s): return hashlib.sha256(s.encode()).hexdigest()

def limit(key, n, window):
    with LOCK:
        now = time.time()
        q("DELETE FROM hits WHERE at<?", now - 86400)
        if q("SELECT COUNT(*) FROM hits WHERE k=? AND at>?", key, now - window)[0][0] >= n: raise Err(429, "rate_limited")
        q("INSERT INTO hits VALUES(?,?)", key, now)

def post_json(url, token, payload):
    req = urllib.request.Request(url, json.dumps(payload).encode(), {"Content-Type": "application/json", "Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=60) as r: return json.loads(r.read() or b"{}")

def send_sms(phone, code):
    if os.getenv("SMS_URL"): post_json(os.environ["SMS_URL"], os.getenv("SMS_TOKEN", ""), {"to": phone, "code": code})
    elif DEV: print(f"[DEV] login code for {phone}: {code}", flush=True)
    else: raise Err(503, "sms_not_configured")

def ask_ai(prompt):
    if not os.getenv("AI_URL"): raise Err(503, "ai_not_configured")
    r = post_json(os.environ["AI_URL"], os.getenv("AI_KEY", ""), {"model": os.getenv("AI_MODEL", ""), "messages": [{"role": "user", "content": prompt}]})
    return r["choices"][0]["message"]["content"]

SEND_CAP = 100   # campaign messages per org per day
OPT_OUT = "لغو: ۱۱"
CATEGORIES = {"supermarket": '["shop"="supermarket"]', "restaurant": '["amenity"="restaurant"]', "clinic": '["amenity"="clinic"]',
    "lawyer": '["office"="lawyer"]', "accountant": '["office"="accountant"]', "company": '["office"="company"]',
    "government": '["office"="government"]', "hardware": '["shop"="hardware"]', "car_repair": '["shop"="car_repair"]', "hotel": '["tourism"="hotel"]'}

def digits(v):
    return str(v).translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789"))

def mobile(v):
    p = re.sub(r"^(\+98|0098)", "0", re.sub(r"[^\d+]", "", digits(v)))
    return p if re.fullmatch(r"09\d{9}", p) else ""

def overpass(query):
    url = os.getenv("OVERPASS_URL", "https://overpass-api.de/api/interpreter")
    req = urllib.request.Request(url, urllib.parse.urlencode({"data": query}).encode(), {"User-Agent": "VisitorAI/1.0"})
    with urllib.request.urlopen(req, timeout=45) as r: return json.loads(r.read())

async def discover(org, b):
    cat, city = b.get("category"), str(b.get("city", "")).strip()
    if cat not in CATEGORIES or not re.fullmatch(r"[\w\u200c ]{2,40}", city): raise Err(400, "bad_search")
    limit(f"find:{org}", 30, 86400)
    f = CATEGORIES[cat]
    query = f'[out:json][timeout:40];area["name"="{city}"]["boundary"="administrative"]->.a;(' + "".join(
        f'nwr(area.a){f}["name"]["{k}"];' for k in ("phone", "contact:phone", "contact:mobile")) + ");out tags 200;"
    try: data = await asyncio.to_thread(overpass, query)
    except Exception: raise Err(502, "search_failed")
    found = {}
    for e in data.get("elements", []):
        t = e.get("tags", {})
        nums = [n for k in ("contact:mobile", "phone", "contact:phone") for n in str(t.get(k, "")).split(";") if n.strip()]
        if not t.get("name") or not nums: continue
        phone = next((mobile(n) for n in nums if mobile(n)), nums[0].strip())
        found[phone] = {"name": str(t["name"])[:100], "phone": phone[:30], "mobile": bool(mobile(phone))}
    return {"results": list(found.values())}

def panel_send(phone, text):
    """True: accepted. False: definitely rejected. Raises when the outcome is unknown."""
    key = os.environ["KAVENEGAR_KEY"]
    data = urllib.parse.urlencode({"receptor": phone, "sender": os.getenv("KAVENEGAR_SENDER", ""), "message": text}).encode()
    try:
        with urllib.request.urlopen(f"https://api.kavenegar.com/v1/{key}/sms/send.json", data, timeout=20) as r:
            return json.loads(r.read())["return"]["status"] == 200
    except urllib.error.HTTPError as e:
        if 400 <= e.code < 500: return False
        raise

async def campaign(org, b):
    items = b.get("items")
    if b.get("approved") is not True or not isinstance(items, list) or not 0 < len(items) <= 10: raise Err(400, "not_approved")
    if not os.getenv("KAVENEGAR_KEY"): raise Err(503, "panel_not_configured")
    out = []
    for it in items:
        rid, text = (it.get("id"), it.get("text")) if isinstance(it, dict) else (None, None)
        if not isinstance(rid, str) or not isinstance(text, str) or not 0 < len(text) <= 600: raise Err(400, "bad_item")
        with LOCK:
            row = q("SELECT body FROM records WHERE org=? AND id=?", org, rid)
            rec = json.loads(row[0][0]) if row else {}
            p = mobile(rec.get("phone", "")); day = time.strftime("%Y-%m-%d")
            if not p or rec.get("optout") or q("SELECT 1 FROM suppress WHERE org=? AND phone=?", org, p) or q("SELECT 1 FROM sent WHERE org=? AND phone=?", org, p):
                out.append({"id": rid, "status": "skipped"}); continue
            if q("SELECT COUNT(*) FROM sent WHERE org=? AND day=?", org, day)[0][0] >= SEND_CAP:
                out.append({"id": rid, "status": "cap"}); continue
            q("INSERT INTO sent VALUES(?,?,?)", org, p, day)   # reserve first: never send twice
        if OPT_OUT not in text: text += "\n" + OPT_OUT
        try: status = "sent" if await asyncio.to_thread(panel_send, p, text) else "failed"
        except Exception: status = "unknown"
        with LOCK:
            if status == "failed": q("DELETE FROM sent WHERE org=? AND phone=?", org, p)
            else:
                row = q("SELECT body FROM records WHERE org=? AND id=?", org, rid)
                if row:
                    rec = json.loads(row[0][0])
                    rec.update(stage="contacted", sentAt=day)
                    note = ("پیامک: " if status == "sent" else "وضعیت ارسال نامشخص (در پنل بررسی شود): ") + text
                    rec["notes"] = [{"d": day, "t": note}] + (rec.get("notes") or [])[:99]
                    put(org, rid, rec)
        out.append({"id": rid, "status": status})
    return {"results": out}

def phone_of(v):
    v = str(v).translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")).strip()
    if not re.fullmatch(r"09\d{9}", v): raise Err(400, "bad_phone")
    return v

async def request_code(b, ip):
    p = phone_of(b.get("phone", ""))
    limit("ip:" + ip, 20, 3600); limit("otp:" + p, 1, 60); limit("otpd:" + p, 8, 86400)
    code = f"{secrets.randbelow(10**6):06d}"
    q("INSERT OR REPLACE INTO otp VALUES(?,?,?,0)", p, h(p + code), time.time() + 180)
    try: await asyncio.to_thread(send_sms, p, code)
    except Err: raise
    except Exception: raise Err(502, "sms_failed")
    return {"ok": True}

def verify(b):
    p = phone_of(b.get("phone", ""))
    code = str(b.get("code", "")).translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")).strip()
    with LOCK:
        row = q("SELECT hash,expires,tries FROM otp WHERE phone=?", p)
        if not row or row[0][1] < time.time() or row[0][2] >= 5: raise Err(401, "bad_code")
        if not hmac.compare_digest(row[0][0], h(p + code)):
            q("UPDATE otp SET tries=tries+1 WHERE phone=?", p); raise Err(401, "bad_code")
        q("DELETE FROM otp WHERE phone=?", p)
        q("INSERT OR IGNORE INTO orgs(phone) VALUES(?)", p)
        org = q("SELECT id FROM orgs WHERE phone=?", p)[0][0]
        token = secrets.token_urlsafe(32)
        q("DELETE FROM sessions WHERE expires<?", time.time())
        q("INSERT INTO sessions VALUES(?,?,?)", h(token), org, time.time() + 30 * 86400)
    return token

def state(org):
    month = time.strftime("%Y-%m")
    return {"records": {i: json.loads(b) for i, b in q("SELECT id,body FROM records WHERE org=?", org)},
            "plan": q("SELECT plan FROM orgs WHERE id=?", org)[0][0],
            "usage": {month: [x[0] for x in q("SELECT lead FROM usage WHERE org=? AND month=?", org, month)]}}

def put(org, rid, body):
    with LOCK:
        if not q("SELECT 1 FROM records WHERE org=? AND id=?", org, rid) and q("SELECT COUNT(*) FROM records WHERE org=?", org)[0][0] >= MAX_RECORDS:
            raise Err(409, "record_limit")
        if body.get("optout") and mobile(body.get("phone", "")): q("INSERT OR IGNORE INTO suppress VALUES(?,?)", org, mobile(body["phone"]))
        q("INSERT OR REPLACE INTO records VALUES(?,?,?)", org, rid, json.dumps(body, ensure_ascii=False))

async def ai(org, b):
    prompt, lead = b.get("prompt"), b.get("lead")
    if not isinstance(prompt, str) or not 0 < len(prompt) <= 12000: raise Err(400, "bad_prompt")
    reserved, month = False, time.strftime("%Y-%m")
    with LOCK:
        if lead is not None:
            if not isinstance(lead, str) or not q("SELECT 1 FROM records WHERE org=? AND id=?", org, lead): raise Err(404, "no_lead")
            if not q("SELECT 1 FROM usage WHERE org=? AND month=? AND lead=?", org, month, lead):
                plan = q("SELECT plan FROM orgs WHERE id=?", org)[0][0]
                if q("SELECT COUNT(*) FROM usage WHERE org=? AND month=?", org, month)[0][0] >= QUOTA[plan]: raise Err(402, "quota")
                reserved = True
        limit(f"ai:{org}", DAILY_AI, 86400)
        if reserved: q("INSERT INTO usage VALUES(?,?,?)", org, month, lead)
    try: return {"text": await asyncio.to_thread(ask_ai, prompt)}
    except BaseException as e:
        if reserved: q("DELETE FROM usage WHERE org=? AND month=? AND lead=?", org, month, lead)
        if isinstance(e, Err) or not isinstance(e, Exception): raise
        raise Err(502, "ai_failed")

async def route(method, path, headers, body, ip):
    cookie = re.search(r"(?:^|;\s*)sid=([\w-]+)", headers.get("cookie", ""))
    token = cookie.group(1) if cookie else ""
    if method != "GET" and not headers.get("content-type", "").startswith("application/json"): raise Err(415, "json_only")
    def set_cookie(v, age): return ("set-cookie", f"sid={v}; Path=/; HttpOnly; SameSite=Strict; Max-Age={age}" + ("" if DEV else "; Secure"))
    if method == "POST" and path == "/api/code": return await request_code(body, ip), []
    if method == "POST" and path == "/api/login": return {"ok": True}, [set_cookie(verify(body), 30 * 86400)]
    s = q("SELECT org FROM sessions WHERE hash=? AND expires>?", h(token), time.time())
    if not s: raise Err(401, "login_required")
    org = s[0][0]
    if method == "GET" and path == "/api/state": return state(org), []
    if method == "POST" and path == "/api/logout":
        q("DELETE FROM sessions WHERE hash=?", h(token)); return {"ok": True}, [set_cookie("", 0)]
    if method == "POST" and path == "/api/discover": return await discover(org, body), []
    if method == "POST" and path == "/api/send": return await campaign(org, body), []
    if method == "POST" and path == "/api/ai": return await ai(org, body), []
    m = re.fullmatch(r"/api/records/(settings|L[a-z0-9]{4,40})", path)
    if m and method == "PUT": put(org, m[1], body); return {"ok": True}, []
    if m and method == "DELETE": q("DELETE FROM records WHERE org=? AND id=?", org, m[1]); return {"ok": True}, []
    raise Err(404, "not_found")

async def app(scope, receive, send):
    if scope["type"] == "lifespan":
        while True:
            t = (await receive())["type"]
            await send({"type": t + ".complete"})
            if t == "lifespan.shutdown": return
    if scope["type"] != "http": return
    headers = {k.decode("latin1"): v.decode("latin1") for k, v in scope["headers"]}
    method, path, extra, status, ctype = scope["method"], scope["path"], [], 200, "application/json"
    try:
        raw = b""
        while True:
            m = await receive()
            if m["type"] == "http.disconnect": return
            raw += m.get("body", b"")
            if len(raw) > 65536: raise Err(413, "too_large")
            if not m.get("more_body"): break
        if method == "GET" and path == "/": out, ctype = (ROOT / "static/index.html").read_bytes(), "text/html; charset=utf-8"
        elif method == "GET" and path in ("/yekan.woff2", "/yekan.ttf"):
            f = ROOT / "static" / path[1:]
            if f.is_file(): out, ctype = f.read_bytes(), "font/" + f.suffix[1:]
            else: status, out = 404, b'{"error":"not_found"}'
        elif method == "GET" and path == "/health": q("SELECT 1"); out = b'{"ok":true}'
        else:
            try: body = json.loads(raw or b"{}")
            except (ValueError, RecursionError): raise Err(400, "bad_json")
            if not isinstance(body, dict): raise Err(400, "bad_json")
            res, extra = await route(method, path, headers, body, (scope.get("client") or ["?"])[0])
            out = json.dumps(res, ensure_ascii=False).encode()
    except Err as e: status, out = e.status, json.dumps({"error": e.code}).encode()
    except Exception as e:
        print("ERROR", method, path, repr(e), file=sys.stderr, flush=True); status, out = 500, b'{"error":"server"}'
    base = [("content-type", ctype), ("cache-control", "no-store"), ("x-content-type-options", "nosniff"), ("x-frame-options", "DENY"),
            ("content-security-policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com")]
    await send({"type": "http.response.start", "status": status, "headers": [(k.encode(), v.encode()) for k, v in base + extra]})
    await send({"type": "http.response.body", "body": out})

if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "set-plan" and sys.argv[3] in "0123":
        n = DB.execute("UPDATE orgs SET plan=? WHERE phone=?", (int(sys.argv[3]), sys.argv[2])).rowcount; print("updated" if n else "phone not found")
    elif len(sys.argv) == 3 and sys.argv[1] == "backup":
        with sqlite3.connect(sys.argv[2]) as target: DB.backup(target)
        print("backup written")
    else: print("usage: python app.py set-plan PHONE 0-3 | backup FILE")
