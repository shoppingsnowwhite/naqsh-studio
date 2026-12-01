#!/usr/bin/env python3
"""
نقش استودیو (Naqsh Studio) — a free, open-source AI creative studio.
Pure stdlib server: serves the static frontend and proxies free AI APIs
(Pollinations — no API key required) for image + text generation, plus
a lightweight account system + cloud gallery (SQLite) and a generic
video-API proxy for optional pro providers (Veo / Kling / any).

Run:  python3 server.py --port 8000
"""

import argparse
import img2img_service
import os
import sys
import json
import sqlite3
import secrets
import hashlib
import hmac
import time
import urllib.error
import threading
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
DB_PATH = os.environ.get("NAQSH_DB", os.path.join(BASE_DIR, "naqsh.db"))

IMAGE_API = "https://image.pollinations.ai/prompt/"
TEXT_API = "https://text.pollinations.ai/"

# Conservative fallback list; /api/models refreshes from the live service.
IMAGE_MODELS = {"sana": "Sana"}
TEXT_MODELS = {"openai-fast": "Default text model"}
_models_cache = {"at": 0, "image": IMAGE_MODELS, "text": TEXT_MODELS}


def available_models():
    if time.time() - _models_cache['at'] > 900:
        for kind, url in [('image', 'https://image.pollinations.ai/models'),
                          ('text', 'https://text.pollinations.ai/models')]:
            try:
                data, _ = fetch_url(url, timeout=12)
                raw = json.loads(data)
                names = [item if isinstance(item, str) else item.get('name') for item in raw]
                names = [n for n in names if isinstance(n, str) and len(n) < 100]
                if names:
                    _models_cache[kind] = {n: n for n in names}
            except Exception:
                pass
        _models_cache['at'] = time.time()
    return {k: _models_cache[k] for k in ('image', 'text')}


_db_lock = threading.Lock()


def init_db():
    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()
    cur.execute("""CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        pw_hash TEXT NOT NULL,
        token TEXT,
        created INTEGER DEFAULT 0)""")
    cur.execute("""CREATE TABLE IF NOT EXISTS gallery(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        thumb TEXT,
        prompt TEXT,
        model TEXT,
        kind TEXT DEFAULT 'image',
        ts INTEGER DEFAULT 0)""")
    cur.execute("""CREATE TABLE IF NOT EXISTS sessions(
        token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)""")
    con.commit()
    con.close()


def db():
    return sqlite3.connect(DB_PATH)


def hash_pw(pw):
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac('sha256', pw.encode(), bytes.fromhex(salt), 600000).hex()
    return f"pbkdf2_sha256$600000${salt}${digest}"


def verify_pw(pw, stored):
    try:
        algorithm, rounds, salt, digest = stored.split('$')
        if algorithm != 'pbkdf2_sha256':
            return False
        actual = hashlib.pbkdf2_hmac('sha256', pw.encode(), bytes.fromhex(salt), int(rounds)).hex()
        return hmac.compare_digest(actual, digest)
    except (ValueError, TypeError):
        return False


def create_session(con, uid, token):
    con.execute('DELETE FROM sessions WHERE expires < ?', (int(time.time()),))
    con.execute('INSERT INTO sessions VALUES(?,?,?)',
                (hashlib.sha256(token.encode()).hexdigest(), uid, int(time.time()) + 86400 * 7))


PROXY_HOSTS = {'queue.fal.run', 'fal.run', 'api.fal.ai', 'api.replicate.com'} | {
    h.strip().lower() for h in os.environ.get('VIDEO_ALLOWED_HOSTS', '').split(',') if h.strip()
}


def check_proxy_url(url):
    u = urllib.parse.urlparse(url)
    if u.scheme != 'https' or u.hostname not in PROXY_HOSTS or u.username or u.password or u.port not in (None, 443):
        raise ValueError('HTTPS provider host is not allowed; configure VIDEO_ALLOWED_HOSTS on your server')


class CheckedRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_proxy_url(newurl)
        if urllib.parse.urlparse(newurl).hostname != urllib.parse.urlparse(req.full_url).hostname:
            raise ValueError('Cross-host proxy redirects are disabled')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_url(url, timeout=180):
    req = urllib.request.Request(url, headers={"User-Agent": "NaqshStudio/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        ctype = resp.headers.get("Content-Type", "application/octet-stream")
        data = resp.read()
    return data, ctype


def read_json_body(handler, max_bytes=2_000_000):
    length = int(handler.headers.get("Content-Length", 0) or 0)
    if length > max_bytes:
        raise ValueError("request body too large")
    if length <= 0:
        return {}
    raw = handler.rfile.read(min(length, max_bytes))
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return {}


def token_from(handler):
    t = handler.headers.get("X-Token") or ""
    return t


def user_by_token(token):
    if not token:
        return None
    con = db()
    row = con.execute("SELECT u.id, u.username FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>?",
                      (hashlib.sha256(token.encode()).hexdigest(), int(time.time()))).fetchone()
    con.close()
    return {"id": row[0], "username": row[1]} if row else None


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body, ctype="text/html; charset=utf-8", extra=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        if extra:
            for k, v in extra.items():
                self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _send_file(self, path):
        if not os.path.isfile(path):
            self._send(404, "Not found", "text/plain; charset=utf-8")
            return
        with open(path, "rb") as f:
            data = f.read()
        ext = os.path.splitext(path)[1].lower()
        ctype = {
            ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
            ".js": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
            ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon",
        }.get(ext, "application/octet-stream")
        self._send(200, data, ctype)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path in ("/", "/index.html"):
            return self._send_file(os.path.join(STATIC_DIR, "index.html"))
        if path.startswith("/static/"):
            rel = path[len("/static/"):]
            full = os.path.normpath(os.path.join(STATIC_DIR, rel))
            if os.path.commonpath([STATIC_DIR, full]) != STATIC_DIR:
                return self._send(403, "Forbidden", "text/plain")
            return self._send_file(full)

        if path.startswith('/api/img2img/jobs/'):
            jid = path.rsplit('/', 1)[-1]
            job = img2img_service.get(jid)
            if job is None:
                return self._send(404, '{"error":"Render not found or expired"}', 'application/json')
            return self._send(200, json.dumps(job), 'application/json')

        if path == "/api/models":
            return self._send(200, json.dumps(available_models(), ensure_ascii=False), "application/json; charset=utf-8")

        if path == "/api/image":
            prompt = qs.get("prompt", [""])[0]
            if not prompt.strip():
                return self._send(400, "prompt is required", "text/plain; charset=utf-8")
            model = qs.get("model", ["sana"])[0]
            seed = qs.get("seed", [""])[0]
            width = qs.get("width", ["1024"])[0]
            height = qs.get("height", ["1024"])[0]
            nologo = qs.get("nologo", ["true"])[0]
            enhance = qs.get("enhance", ["false"])[0]
            neg = qs.get("negative", [""])[0]
            full_prompt = f"{prompt} --no {neg}" if neg.strip() else prompt
            params = {"model": model, "seed": seed, "width": width, "height": height, "nologo": nologo, "enhance": enhance}
            params = {k: v for k, v in params.items() if v not in ("", None)}
            query = urllib.parse.urlencode(params)
            url = IMAGE_API + urllib.parse.quote(full_prompt) + ("?" + query if query else "")
            try:
                data, ctype = fetch_url(url, timeout=200)
                self._send(200, data, ctype, extra={"X-Image-Url": url})
            except Exception as e:
                self._send(502, f"image generation failed: {e}", "text/plain; charset=utf-8")
            return

        if path == "/api/chat":
            msg = qs.get("msg", [""])[0]
            if not msg.strip():
                return self._send(400, "msg is required", "text/plain; charset=utf-8")
            model = qs.get("model", ["openai-fast"])[0]
            system = qs.get("system", [""])[0]
            prompt = f"{system}\n\n{msg}" if system.strip() else msg
            url = TEXT_API + urllib.parse.quote(prompt) + f"?model={urllib.parse.quote(model)}"
            try:
                data, ctype = fetch_url(url, timeout=180)
                self._send(200, data, "text/plain; charset=utf-8")
            except Exception as e:
                self._send(502, f"chat failed: {e}", "text/plain; charset=utf-8")
            return

        if path == "/api/auth/me":
            u = user_by_token(token_from(self))
            if not u:
                return self._send(401, json.dumps({"error": "unauthorized"}), "application/json; charset=utf-8")
            return self._send(200, json.dumps(u), "application/json; charset=utf-8")

        if path == "/api/gallery":
            u = user_by_token(token_from(self))
            if not u:
                return self._send(401, json.dumps({"error": "unauthorized"}), "application/json; charset=utf-8")
            con = db()
            rows = con.execute("SELECT id, thumb, prompt, model, kind, ts FROM gallery WHERE user_id=? ORDER BY id DESC", (u["id"],)).fetchall()
            con.close()
            items = [{"id": r[0], "thumb": r[1], "prompt": r[2], "model": r[3], "kind": r[4], "ts": r[5]} for r in rows]
            return self._send(200, json.dumps({"items": items}), "application/json; charset=utf-8")

        self._send(404, "Not found", "text/plain; charset=utf-8")

    def do_POST(self):
        try:
            return self._post()
        except (ValueError, TypeError, AttributeError) as e:
            return self._send(400, json.dumps({'error': str(e)}), 'application/json')

    def _post(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == '/api/img2img':
            d = read_json_body(self, max_bytes=4_100_000)
            try:
                jid = img2img_service.submit(d)
            except img2img_service.BusyError as e:
                return self._send(429, json.dumps({'error': str(e)}), 'application/json')
            return self._send(202, json.dumps({'id': jid, 'status': 'queued'}), 'application/json')

        if path == "/api/auth/logout":
            con = db()
            con.execute('DELETE FROM sessions WHERE token_hash=?', (hashlib.sha256(token_from(self).encode()).hexdigest(),))
            con.commit()
            con.close()
            return self._send(200, '{"ok":true}', 'application/json')

        if path == "/api/auth/signup":
            d = read_json_body(self)
            username = (d.get("username") or "").strip()
            password = d.get("password") or ""
            if not 3 <= len(username) <= 60 or not 8 <= len(password) <= 200:
                return self._send(400, json.dumps({"error": "username: 3-60 characters; password: 8-200 characters"}), "application/json; charset=utf-8")
            token = secrets.token_hex(16)
            with _db_lock:
                con = db()
                try:
                    con.execute("INSERT INTO users(username, pw_hash, token, created) VALUES(?,?,?,?)",
                                (username, hash_pw(password), token, int(__import__("time").time())))
                    uid = con.execute('SELECT id FROM users WHERE username=?', (username,)).fetchone()[0]
                    create_session(con, uid, token)
                    con.execute('UPDATE users SET token=NULL WHERE id=?', (uid,))
                    con.commit()
                except sqlite3.IntegrityError:
                    con.close()
                    return self._send(409, json.dumps({"error": "username taken"}), "application/json; charset=utf-8")
                con.close()
            return self._send(200, json.dumps({"token": token, "username": username}), "application/json; charset=utf-8")

        if path == "/api/auth/login":
            d = read_json_body(self)
            username = (d.get("username") or "").strip()
            password = d.get("password") or ""
            token = secrets.token_hex(16)
            with _db_lock:
                con = db()
                row = con.execute("SELECT id, pw_hash FROM users WHERE username=?", (username,)).fetchone()
                if not row or not verify_pw(password, row[1]):
                    con.close()
                    return self._send(401, json.dumps({"error": "invalid credentials"}), "application/json; charset=utf-8")
                create_session(con, row[0], token)
                con.commit()
                con.close()
            return self._send(200, json.dumps({"token": token, "username": username}), "application/json; charset=utf-8")

        if path == "/api/gallery":
            u = user_by_token(token_from(self))
            if not u:
                return self._send(401, json.dumps({"error": "unauthorized"}), "application/json; charset=utf-8")
            d = read_json_body(self)
            thumb = (d.get("thumb") or "")[:2_000_000]
            if not thumb.startswith(('data:image/jpeg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,')):
                return self._send(400, '{"error":"only image data thumbnails allowed"}', 'application/json')
            prompt = (d.get("prompt") or "")[:500]
            model = (d.get("model") or "")[:60]
            kind = (d.get("kind") or "image")[:20]
            with _db_lock:
                con = db()
                cur = con.execute("INSERT INTO gallery(user_id, thumb, prompt, model, kind, ts) VALUES(?,?,?,?,?,?)",
                                 (u["id"], thumb, prompt, model, kind, int(__import__("time").time())))
                con.commit()
                gid = cur.lastrowid
                con.close()
            return self._send(200, json.dumps({"id": gid}), "application/json; charset=utf-8")

        if path == "/api/proxy":
            # Generic forwarder for optional pro video providers (Veo / Kling / any).
            # For self-hosted use; restricts to https and caps body size.
            d = read_json_body(self, max_bytes=5_000_000)
            url = d.get("url", "")
            check_proxy_url(url)
            method = (d.get("method") or "POST").upper()
            if method not in ('GET', 'POST'):
                raise ValueError('method not allowed')
            headers = {k: str(v) for k, v in (d.get("headers") or {}).items() if k.lower() in ('authorization', 'content-type', 'prefer', 'accept')}
            headers.setdefault('Content-Type', 'application/json')
            body = d.get("body")
            data = None
            if isinstance(body, (dict, list)):
                data = json.dumps(body).encode("utf-8")
                headers.setdefault("Content-Type", "application/json")
            elif isinstance(body, str):
                data = body.encode("utf-8")
            req = urllib.request.Request(url, data=data, method=method, headers=headers)
            try:
                with urllib.request.build_opener(CheckedRedirect).open(req, timeout=180) as resp:
                    out = resp.read(5_000_001)
                    if len(out) > 5_000_000:
                        raise ValueError("provider response too large")
                    ctype = resp.headers.get("Content-Type", "application/json")
                if "application/json" in ctype or ctype.startswith("text"):
                    try:
                        out = out.decode("utf-8")
                    except Exception:
                        pass
                self._send(200, out, ctype if isinstance(out, bytes) else "application/json; charset=utf-8")
            except urllib.error.HTTPError as e:
                self._send(e.code, json.dumps({"error": e.read(2000).decode('utf-8', errors='replace')}), 'application/json')
            except Exception as e:
                self._send(502, json.dumps({"error": str(e)}), "application/json; charset=utf-8")
            return

        self._send(404, "Not found", "text/plain; charset=utf-8")

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/gallery/"):
            gid = parsed.path.rsplit("/", 1)[-1]
            u = user_by_token(token_from(self))
            if not u:
                return self._send(401, json.dumps({"error": "unauthorized"}), "application/json; charset=utf-8")
            with _db_lock:
                con = db()
                con.execute("DELETE FROM gallery WHERE id=? AND user_id=?", (gid, u["id"]))
                con.commit()
                con.close()
            return self._send(200, json.dumps({"ok": True}), "application/json; charset=utf-8")
        self._send(404, "Not found", "text/plain; charset=utf-8")

    def log_message(self, fmt, *args):
        sys.stderr.write("[naqsh] " + (fmt % args) + "\n")


def main():
    parser = argparse.ArgumentParser(description="Naqsh Studio — free AI creative studio server")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8000")))
    parser.add_argument("--host", type=str, default="0.0.0.0")
    args = parser.parse_args()

    init_db()
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"✨ نقش استودیو در حال اجرا: http://{args.host}:{args.port}")
    print("   (Press Ctrl+C to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nخداحافظ 👋")
        httpd.shutdown()


if __name__ == "__main__":
    main()
