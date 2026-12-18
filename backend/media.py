"""Cache only known film assets. No account information goes to external services."""
import json
import re
import threading
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse
from flask import send_file, abort

FILMS = json.loads(Path(__file__).with_name('films.json').read_text(encoding='utf8'))
POSTERS = Path(__file__).with_name("posters")
locks = [threading.Lock() for f in FILMS]


def download(url, limit):
    if urlparse(url).scheme != 'https':
        raise ValueError()
    req = Request(url, headers={'User-Agent': 'Kesh/1.0'})
    with urlopen(req, timeout=5) as resp:
        buf = resp.read(limit + 1)
        if len(buf) > limit:
            raise ValueError()
        return buf


def portrait(buf):
    # Reject landscape thumbnails before caching so the next provider can be tried.
    import struct
    try:
        if buf.startswith(b'\x89PNG'):
            w, h = struct.unpack_from('>II', buf, 16)
        elif buf.startswith(b'RIFF'):
            if buf[12:16] == b'VP8X':
                w, h = [1 + int.from_bytes(buf[j:j + 3], 'little') for j in (24, 27)]
            elif buf[12:16] == b'VP8L':
                n = struct.unpack_from('<I', buf, 21)[0]
                w, h = (n & 16383) + 1, ((n >> 14) & 16383) + 1
            else:
                w, h = struct.unpack_from('<HH', buf, 26)
        elif buf.startswith(b'\xff\xd8'):
            pos = 2
            while pos < len(buf):
                while buf[pos] == 255:
                    pos += 1
                marker = buf[pos]
                if marker in (192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207):
                    h, w = struct.unpack_from('>HH', buf, pos + 4)
                    break
                length = struct.unpack_from('>H', buf, pos + 1)[0]
                if length < 2 or marker == 218:
                    return False
                pos += length + 1
            else:
                return False
        else:
            return False
        return w >= 120 and .55 * h <= w <= .81 * h
    except (IndexError, struct.error):
        return False


def wiki_poster(f):
    try:
        url = json.loads(download('https://api.imdbapi.dev/titles/' + f['imdb'], 500000))['primaryImage']['url']
        if urlparse(url).hostname == 'm.media-amazon.com':
            yield url
    except Exception:
        pass
    try:
        info = json.loads(download('https://en.wikipedia.org/api/rest_v1/page/summary/' + f['wiki'], 500000))
        pic = info['originalimage']
        if urlparse(pic['source']).hostname == 'upload.wikimedia.org' and .55 < pic['width'] / pic['height'] < .81:
            yield pic['source']
    except Exception:
        return


def install(app, folder):
    cache = folder / 'media'
    cache.mkdir(exist_ok=True)

    def metadata(i):
        imdb = FILMS[i]['imdb']
        file = cache / (imdb + '.json')
        with locks[i]:
            try:
                if file.exists():
                    return json.loads(file.read_text(encoding='utf8'))
                result = json.loads(download('https://v3-cinemeta.strem.io/meta/movie/' + imdb + '.json', 1000000))['meta']
                info = {k: str(result.get(k) or '') for k in ('imdbRating', 'poster', 'background')}
                file.write_text(json.dumps(info), encoding='utf8')
                return info
            except Exception:
                return {}

    @app.get('/film-info/<int:i>')
    def info(i):
        if not 0 <= i < len(FILMS):
            abort(404)
        rating = metadata(i).get('imdbRating', '')
        return {'rating': rating if re.fullmatch(r'[0-9](?:[.][0-9])?|10', rating) else ''}

    @app.get('/artwork/<int:i>/<kind>')
    def artwork(i, kind):
        if not 0 <= i < len(FILMS) or kind not in ('poster', 'background'):
            abort(404)
        f = FILMS[i]
        bundled = POSTERS / (f['imdb'] + '.jpg')
        if not bundled.exists():
            bundled = bundled.with_suffix('.webp')
        if kind == 'poster' and bundled.is_file():
            return send_file(bundled, mimetype="image/webp" if bundled.suffix == ".webp" else "image/jpeg", max_age=86400)
        path = cache / (f['imdb'] + '-' + kind + '.img')
        if kind == 'poster' and i in (11, 12):
            path = cache / (f['imdb'] + '-poster-v3.img')

        def sources():
            if kind == 'poster' and f.get('portrait'):
                yield f['portrait']
                if i in (11, 12):
                    yield f['portrait'].replace('/w500/', '/original/')
            if kind == 'poster':
                yield from f.get('extra', [])
            candidate = metadata(i).get(kind, '')
            if urlparse(candidate).hostname in ('images.metahub.space', 'image.tmdb.org', 'm.media-amazon.com', 'images.cinemeta.strem.io'):
                yield candidate
            yield 'https://images.metahub.space/' + kind + '/medium/' + f['imdb'] + '/img'
            if kind == 'poster':
                yield f['poster']
                yield from wiki_poster(f)
            else:
                yield 'https://i.ytimg.com/vi/' + f['video'] + '/hqdefault.jpg'

        if not path.exists() or (kind == 'poster' and not portrait(path.read_bytes())):
            seen = set()
            for url in sources():
                if url in seen:
                    continue
                seen.add(url)
                try:
                    buf = download(url, 8_000_000)
                    if len(buf) < 2500 or not buf.startswith((bytes.fromhex('ffd8ff'), bytes.fromhex('89504e47'), b'RIFF')):
                        continue
                    if kind == 'poster' and not portrait(buf):
                        continue
                    with locks[i]:
                        temp = path.with_suffix('.tmp')
                        temp.write_bytes(buf)
                        temp.replace(path)
                    break
                except Exception:
                    continue
            else:
                abort(404)
        with path.open('rb') as stream:
            signature = stream.read(4)
        mime = 'image/webp' if signature == b'RIFF' else 'image/png' if signature[1:] == b'PNG' else 'image/jpeg'
        return send_file(path, mimetype=mime, max_age=86400)


def warm_cache(app):
    # A single daemon worker leaves the UI responsive while preparing offline artwork.
    def worker():
        for kind, count in [('poster', len(FILMS)), ('background', len(FILMS))]:
            for i in range(count):
                try:
                    with app.test_request_context('/artwork/%s/%s' % (i, kind)):
                        response = app.view_functions['artwork'](i, kind)
                        response.close()
                except Exception:
                    continue
    threading.Thread(target=worker, daemon=True).start()