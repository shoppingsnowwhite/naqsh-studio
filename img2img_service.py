"""No-key SDXL Turbo adapter for a public Gradio Space.
Uploads happen only after explicit consent. No original image is stored locally.
Upstream may retain images; unsuitable for confidential content.
"""
import base64
import binascii
import json
import secrets
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

SPACE_URL = 'https://manjushri-sdxl-turbo-img2img-cpu.hf.space'
API = SPACE_URL + '/gradio_api'
MAX_IMAGE = 3_000_000
_jobs = {}
_lock = threading.Lock()
_slot = threading.BoundedSemaphore(1)


class BusyError(Exception):
    pass


def decode_request(d):
    if not isinstance(d, dict):
        raise ValueError('Expected JSON object')
    if d.get('consent') is not True:
        raise ValueError('Explicit consent to third-party image processing is required')
    prompt = d.get('prompt')
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 1600:
        raise ValueError('Prompt must contain 1–1600 characters')
    image = d.get('image')
    if not isinstance(image, str) or len(image) > 4_000_100:
        raise ValueError('Image is missing or too large')
    try:
        prefix, encoded = image.split(',', 1)
        mime = {'data:image/jpeg;base64': 'image/jpeg', 'data:image/png;base64': 'image/png',
                'data:image/webp;base64': 'image/webp'}[prefix]
        raw = base64.b64decode(encoded, validate=True)
    except (ValueError, KeyError, binascii.Error):
        raise ValueError('Invalid PNG, JPEG or WebP image')
    valid = ((mime == 'image/jpeg' and raw.startswith(b'\xff\xd8\xff')) or
             (mime == 'image/png' and raw.startswith(b'\x89PNG\r\n\x1a\n')) or
             (mime == 'image/webp' and raw[:4] == b'RIFF' and raw[8:12] == b'WEBP'))
    if not valid or not 12 <= len(raw) <= MAX_IMAGE:
        raise ValueError('Invalid image signature or image size')
    strength = float(d.get('strength', 0.45))
    if not 0.1 <= strength <= 0.85:
        raise ValueError('Strength must be between 0.10 and 0.85')
    return raw, mime, prompt.strip(), strength


def submit(d):
    args = decode_request(d)
    if not _slot.acquire(blocking=False):
        raise BusyError('Another render is running. Please try again after it finishes.')
    jid = secrets.token_hex(24)
    with _lock:
        cutoff = time.time() - 1800
        for key in list(_jobs):
            if _jobs[key]['created'] < cutoff:
                del _jobs[key]
        if len(_jobs) >= 20:
            oldest = min(_jobs, key=lambda k: _jobs[k]['created'])
            del _jobs[oldest]
        _jobs[jid] = {'status': 'queued', 'stage': 'uploading', 'created': time.time()}
    threading.Thread(target=_worker, args=(jid, *args), daemon=True).start()
    return jid


def get(jid):
    with _lock:
        job = _jobs.get(jid)
        if job is None or time.time() - job['created'] > 1800:
            return None
        return dict(job)


def _update(jid, **fields):
    with _lock:
        if jid in _jobs:
            _jobs[jid].update(fields)


def _request(url, data=None, headers=None, timeout=45):
    req = urllib.request.Request(url, data=data, headers=headers or {})
    return urllib.request.urlopen(req, timeout=timeout)


def _json(url, data, headers=None):
    if isinstance(data, dict):
        data = json.dumps(data).encode()
        headers = {'Content-Type': 'application/json'}
    with _request(url, data, headers) as r:
        return json.loads(r.read(1_000_000))


def _worker(jid, raw, mime, prompt, strength):
    try:
        # The diffusion model responds best to English; translate non-Latin prompts.
        if re.search(r'[\u0600-\u06ff\u0400-\u04ff\u4e00-\u9fff\u3040-\u30ff]', prompt):
            _update(jid, status='processing', stage='translating')
            translate_url = 'https://translate.googleapis.com/translate_a/single?' + urllib.parse.urlencode({
                'client': 'gtx', 'sl': 'auto', 'tl': 'en', 'dt': 't', 'q': prompt})
            try:
                with _request(translate_url, timeout=30) as tr:
                    translated_data = json.loads(tr.read(32000))
                translated = ''.join(part[0] for part in translated_data[0] if part[0]).strip()
            except Exception:
                raise ValueError('Automatic prompt translation is unavailable. Please enter a short English prompt and try again.')
            if not translated or translated.startswith(('{', '<')) or len(translated) > 2000:
                raise ValueError('Prompt translation unavailable; please use a short English prompt and try again.')
            prompt = translated
            _update(jid, stage='uploading')
        boundary = secrets.token_hex(20)
        ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[mime]
        multipart = (f'--{boundary}\r\nContent-Disposition: form-data; name="files"; filename="source.{ext}"\r\nContent-Type: {mime}\r\n\r\n'.encode()
                     + raw + f'\r\n--{boundary}--\r\n'.encode())
        uploaded = _json(API + '/upload', multipart, {'Content-Type': 'multipart/form-data; boundary=' + boundary})
        raw = None
        if not isinstance(uploaded, list) or not uploaded or not isinstance(uploaded[0], str):
            raise ValueError('Unexpected upload response from image provider')
        call = _json(API + '/call/predict', {'data': [
            {'path': uploaded[0], 'meta': {'_type': 'gradio.FileData'}},
            prompt, 5, 0, strength]})
        eid = call.get('event_id', '')
        if not isinstance(eid, str) or not eid.isalnum() or len(eid) > 128:
            raise ValueError('Provider did not return a render job')
        _update(jid, status='processing', stage='rendering')
        deadline, event, result = time.time() + 300, '', None
        with _request(API + '/call/predict/' + eid, timeout=65) as stream:
            while time.time() < deadline:
                line = stream.readline(1_000_001)
                if not line:
                    break
                if len(line) > 1_000_000:
                    raise ValueError('Provider event too large')
                line = line.decode('utf-8').strip()
                if line.startswith('event:'):
                    event = line[6:].strip()
                elif line.startswith('data:'):
                    payload = json.loads(line[5:].strip())
                    if event == 'error':
                        raise ValueError('The public image provider failed or reached its limit. Try later.')
                    if event == 'complete':
                        result = payload
                        break
        if not result or not isinstance(result, list) or not isinstance(result[0], dict):
            raise ValueError('Provider timed out or returned no image. No substitute image was generated.')
        url = result[0].get('url', '')
        if not url.startswith(SPACE_URL + '/gradio_api/file='):
            raise ValueError('Unexpected result URL from image provider')
        with _request(url) as response:
            # Same fixed origin only, including after redirects.
            if urllib.parse.urlparse(response.url).hostname != urllib.parse.urlparse(SPACE_URL).hostname:
                raise ValueError('Unexpected image redirect')
            image = response.read(MAX_IMAGE + 1)
            out_mime = response.headers.get_content_type()
        if len(image) > MAX_IMAGE or out_mime not in ('image/png', 'image/jpeg', 'image/webp'):
            raise ValueError('Provider returned an invalid image')
        out = 'data:' + out_mime + ';base64,' + base64.b64encode(image).decode()
        _update(jid, status='complete', stage='complete', image=out, model='SDXL Turbo · public HF Space', prompt=prompt)
    except urllib.error.HTTPError as e:
        _update(jid, status='failed', error=f'Image provider HTTP {e.code}. The free service may be busy or unavailable.')
    except Exception as e:
        _update(jid, status='failed', error=str(e)[:400])
    finally:
        _slot.release()
