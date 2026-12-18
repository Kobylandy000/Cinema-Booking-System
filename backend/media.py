"""Cache only known film assets. No account information goes to external services."""
import json
import re
import threading
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse
from flask import send_file, abort

FILMS = json.loads(Path(__file__).with_name('films.json').read_text(encoding='utf8'))
locks = [threading.Lock() for f in FILMS]


def download(url, limit):
    if urlparse(url).scheme != 'https':
        raise ValueError()
    req = Request(url, headers={'User-Agent':'QatarCinema/1.0'})
    with urlopen(req, timeout=5) as resp:
        buf = resp.read(limit+1)
        if len(buf)>limit:
            raise ValueError()
        return buf


def wiki_poster(f):
    try:
        info=json.loads(download('https://en.wikipedia.org/api/rest_v1/page/summary/'+f['wiki'], 500000))
        pic=info['originalimage']
        if urlparse(pic['source']).hostname=='upload.wikimedia.org' and .55 < pic['width']/pic['height'] < .81:
            yield pic['source']
    except Exception:
        return


def install(app, folder):
    cache = folder / 'media'
    cache.mkdir(exist_ok=True)
    def metadata(i):
        imdb = FILMS[i]['imdb']
        file = cache / (imdb+'.json')
        with locks[i]:
            try:
                if file.exists():
                    return json.loads(file.read_text(encoding='utf8'))
                result = json.loads(download('https://v3-cinemeta.strem.io/meta/movie/'+imdb+'.json',1000000))['meta']
                info = {k: str(result.get(k) or '') for k in ('imdbRating','poster','background')}
                file.write_text(json.dumps(info),encoding='utf8')
                return info
            except Exception:
                return {}

    @app.get('/film-info/<int:i>')
    def info(i):
        if not 0<=i<len(FILMS):
            abort(404)
        rating = metadata(i).get('imdbRating','')
        return {'rating':rating if re.fullmatch(r'[0-9](?:[.][0-9])?|10',rating) else ''}

    @app.get('/artwork/<int:i>/<kind>')
    def artwork(i,kind):
        if not 0<=i<len(FILMS) or kind not in ('poster','background'):
            abort(404)
        f=FILMS[i]
        path=cache/(f['imdb']+'-'+kind+'.img')
        if not path.exists():
            meta=metadata(i)
            urls=[f["portrait"]] if kind=="poster" and "portrait" in f else []
            candidate=meta.get(kind,'')
            if urlparse(candidate).hostname in ('images.metahub.space','image.tmdb.org','m.media-amazon.com','images.cinemeta.strem.io'):
                urls.append(candidate)
            urls.append('https://images.metahub.space/'+kind+'/medium/'+f['imdb']+'/img')
            if kind=='poster':
                urls.append(f['poster'])
            else:
                urls.append('https://i.ytimg.com/vi/'+f['video']+'/hqdefault.jpg')
            from itertools import chain
            for url in chain(dict.fromkeys(urls), wiki_poster(f) if kind=="poster" else ()):
                try:
                    buf=download(url,8_000_000)
                    if len(buf)<2500 or not buf.startswith((bytes.fromhex('ffd8ff'),bytes.fromhex('89504e47'),b'RIFF')):
                        continue
                    with locks[i]:
                        temp=path.with_suffix('.tmp')
                        temp.write_bytes(buf)
                        temp.replace(path)
                    break
                except Exception:
                    continue
        if not path.exists():
            abort(404)
        with path.open('rb') as stream:
            signature=stream.read(4)
        mime='image/webp' if signature==b'RIFF' else 'image/png' if signature[1:]==b'PNG' else 'image/jpeg'
        return send_file(path,mimetype=mime,max_age=86400)


def warm_cache(app):
    # A single daemon worker leaves the UI responsive while preparing offline artwork.
    def worker():
        for kind, count in [('poster',len(FILMS)), ('background',6)]:
            for i in range(count):
                try:
                    with app.test_request_context('/artwork/%s/%s' % (i,kind)):
                        response=app.view_functions['artwork'](i,kind)
                        response.close()
                except Exception:
                    continue
    threading.Thread(target=worker,daemon=True).start()
