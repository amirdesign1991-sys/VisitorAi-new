import asyncio, json, os
os.environ.update(DB_PATH=":memory:", DEV="1")
import pytest, app as A

def call(method, path, body=None, cookie="", ctype="application/json"):
    sent = []
    async def receive(): return {"type": "http.request", "body": json.dumps(body or {}).encode()}
    async def send(m): sent.append(m)
    asyncio.run(A.app({"type": "http", "method": method, "path": path, "client": ["1.1.1.1", 1],
        "headers": [(b"content-type", ctype.encode()), (b"cookie", cookie.encode())]}, receive, send))
    hd = {k.decode(): v.decode() for k, v in sent[0]["headers"]}
    return sent[0]["status"], json.loads(sent[1]["body"]), hd.get("set-cookie", "").split(";")[0]

@pytest.fixture(autouse=True)
def clean(monkeypatch):
    for t in ["orgs", "otp", "sessions", "records", "usage", "hits", "sent", "suppress"]: A.q(f"DELETE FROM {t}")
    box = {}
    monkeypatch.setattr(A, "send_sms", lambda p, c: box.__setitem__(p, c))
    monkeypatch.setattr(A, "ask_ai", lambda p: "ok")
    clean.box = box

def login(phone):
    assert call("POST", "/api/code", {"phone": phone})[0] == 200
    s, _, c = call("POST", "/api/login", {"phone": phone, "code": clean.box[phone]}); assert s == 200
    return c

def test_auth_required_and_json_only():
    assert call("GET", "/api/state")[0] == 401
    assert call("POST", "/api/code", {}, ctype="text/plain")[0] == 415

def test_wrong_code_locks():
    call("POST", "/api/code", {"phone": "09120000000"}); good = clean.box["09120000000"]
    for _ in range(5): assert call("POST", "/api/login", {"phone": "09120000000", "code": "x"})[0] == 401
    assert call("POST", "/api/login", {"phone": "09120000000", "code": good})[0] == 401

def test_otp_rate_limit():
    call("POST", "/api/code", {"phone": "09120000000"})
    assert call("POST", "/api/code", {"phone": "09120000000"})[0] == 429

def test_tenant_isolation():
    a, b = login("09120000001"), login("09120000002")
    assert call("PUT", "/api/records/Labcd", {"name": "x"}, a)[0] == 200
    assert call("GET", "/api/state", cookie=b)[1]["records"] == {}
    call("DELETE", "/api/records/Labcd", cookie=b)
    assert "Labcd" in call("GET", "/api/state", cookie=a)[1]["records"]
    assert call("POST", "/api/ai", {"prompt": "p", "lead": "Labcd"}, b)[0] == 404

def test_quota_and_refund(monkeypatch):
    c = login("09120000003"); monkeypatch.setattr(A, "QUOTA", [1, 1, 1, 1])
    for i in ("Laaaa", "Lbbbb"): call("PUT", "/api/records/" + i, {}, c)
    def boom(p): raise OSError()
    monkeypatch.setattr(A, "ask_ai", boom)
    assert call("POST", "/api/ai", {"prompt": "p", "lead": "Laaaa"}, c)[0] == 502
    monkeypatch.setattr(A, "ask_ai", lambda p: "ok")
    assert call("POST", "/api/ai", {"prompt": "p", "lead": "Lbbbb"}, c)[0] == 200
    assert call("POST", "/api/ai", {"prompt": "p", "lead": "Laaaa"}, c)[0] == 402

def test_logout():
    c = login("09120000004"); call("POST", "/api/logout", {}, c)
    assert call("GET", "/api/state", cookie=c)[0] == 401

def test_send_needs_approval_never_twice_respects_optout(monkeypatch):
    c = login("09120000005"); out = []
    monkeypatch.setenv("KAVENEGAR_KEY", "k"); monkeypatch.setattr(A, "panel_send", lambda p, t: out.append((p, t)) or True)
    call("PUT", "/api/records/Laaaa", {"phone": "۰۹۱۲۱۱۱۱۱۱۱"}, c)
    call("PUT", "/api/records/Lbbbb", {"phone": "09122222222", "optout": True}, c)
    call("PUT", "/api/records/Lcccc", {"phone": "+989122222222"}, c)
    items = [{"id": i, "text": "hi"} for i in ("Laaaa", "Lbbbb", "Lcccc")]
    assert call("POST", "/api/send", {"items": items}, c)[0] == 400
    for _ in range(2): assert call("POST", "/api/send", {"approved": True, "items": items}, c)[0] == 200
    assert [p for p, _ in out] == ["09121111111"] and A.OPT_OUT in out[0][1]

def test_discover(monkeypatch):
    c = login("09120000006")
    monkeypatch.setattr(A, "overpass", lambda q: {"elements": [{"tags": {"name": "x", "phone": "+98 912 333 4444"}}]})
    assert call("POST", "/api/discover", {"category": "hotel", "city": "تهران"}, c)[1]["results"][0]["phone"] == "09123334444"
    assert call("POST", "/api/discover", {"category": "hotel", "city": 'a"];'}, c)[0] == 400
