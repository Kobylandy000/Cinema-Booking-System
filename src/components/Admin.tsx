import films from '../media.json';
import { useEffect, useState, type FormEvent } from 'react';
import { PenLine, Trash2, Plus, X } from 'lucide-react';
import { useI18n, LANGS } from '@/i18n';
import { api, message, price, day, time } from '@/lib/bookingApi';
import {
  genres,
  splitGenres,
  type User,
  type Catalog,
  type Movie,
  type Cinema,
  type Screening
} from '@/types/ticketing';
import Tickets from './Tickets';

const tabs = ['movies', 'cinemas', 'screenings', 'bookings', 'users'] as const;
type Tab = typeof tabs[number];
type Kind = Exclude<Tab, 'users' | 'bookings'>;
type Entry = Partial<Movie & Cinema & Screening>;
type AdminUser = User & { cashback?: number };

function Editor({ kind, row, data, close, refresh }: { kind: Kind; row: Entry; data: Catalog; close: () => void; refresh: () => void }) {
  const { t, lang } = useI18n();
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const payload: Record<string, string | number> = {};
    const formData = new FormData(e.currentTarget);

    formData.forEach((v, k) => {
      if (k !== 'genre') {
        payload[k] = [
          'age',
          'minutes',
          'art',
          'hall',
          'price',
          'movie_id',
          'cinema_id'
        ].includes(k)
          ? Number(v)
          : String(v);
      }
    });

    if (kind === 'movies') {
      const selected = formData.getAll('genre').map(String);
      if (!selected.length) {
        setErr('Choose at least one genre');
        setBusy(false);
        return;
      }
      payload.genre = selected.join(', ');
    }

    try {
      await api('admin/' + kind + (row.id ? '/' + row.id : ''), row.id ? 'PUT' : 'POST', payload);
      close();
      refresh();
    } catch (ex) {
      setErr(message(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="editor panel" onSubmit={save}>
      <div className="between wide">
        <h2>{t(row.id ? 'Edit' : 'Add')} · {t(kind)}</h2>
        <button type="button" aria-label={t('Close')} onClick={close}><X size={20} /></button>
      </div>
      {kind === 'movies' ? (
        <>
          {LANGS.map(l => (
            <label key={l.code}>
              {t('Title')} ({l.name})
              <input name={l.code} defaultValue={row[l.code]} required maxLength={65} />
            </label>
          ))}
          {LANGS.map(l => (
            <label key={l.code}>
              {t('Description')} ({l.name})
              <textarea name={'plot_' + l.code} defaultValue={row[`plot_${l.code}`]} required maxLength={450} />
            </label>
          ))}
          <div className="admin-genres wide">
            <label>{t('Genres')}</label>
            <div className="admin-genre-grid">
              {genres.map(genre => (
                <label key={genre} className="admin-genre-option">
                  <input
                    type="checkbox"
                    name="genre"
                    value={genre}
                    defaultChecked={splitGenres(row.genre).includes(genre)}
                  />
                  <span>{t(genre)}</span>
                </label>
              ))}
            </div>
          </div>
          <label>{t('Duration')} ({t('min')})<input type="number" min={1} max={300} required name="minutes" defaultValue={row.minutes ?? 100} /></label>
          <label>{t('Age limit')}<input type="number" min={0} max={21} required name="age" defaultValue={row.age ?? 12} /></label>
          <label>
            {t('Image')}
            <select name="art" defaultValue={row.art}>
              {['Space', 'Car', 'Rider', 'Couple', 'Mountain', 'Robot'].map((item, i) => (
                <option key={i} value={i}>{t(item)}</option>
              ))}
              {films.map((film, i) => (
                <option key={i + 6} value={i + 6}>{film[lang]}</option>
              ))}
            </select>
          </label>
        </>
      ) : kind === 'cinemas' ? (
        <>
          <label>{t('Name')}<input name="name" defaultValue={row.name} maxLength={50} required /></label>
          <label>{t('Address')}<input name="address" defaultValue={row.address} maxLength={140} required /></label>
        </>
      ) : (
        <>
          <label>
            {t('Movie')}
            <select required name="movie_id" defaultValue={row.movie_id}>
              {data.movies.map(m => <option value={m.id} key={m.id}>{m[lang]}</option>)}
            </select>
          </label>
          <label>
            {t('Cinema')}
            <select required name="cinema_id" defaultValue={row.cinema_id}>
              {data.cinemas.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>{t('Hall')}<input required min={1} max={99} name="hall" type="number" defaultValue={row.hall ?? 1} /></label>
          <label>{t('Start time')}<input required name="starts" type="datetime-local" min={data.now} defaultValue={row.starts} /></label>
          <label>{t('Price')} (₸)<input required type="number" name="price" min={1} max={999999} defaultValue={row.price ?? 2000} /></label>
          <label>
            {t('Audio')}
            <select name="audio" defaultValue={row.audio}>
              {LANGS.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
        </>
      )}
      {err && <p className="wide" role="alert">{t(err)}</p>}
      <div className="wide"><button disabled={busy} className="cta">{t('Save')}</button></div>
    </form>
  );
}

export default function Admin({ user }: { user: User }) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<Tab>('movies');
  const [data, setData] = useState<Catalog>();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [version, load] = useState(0);
  const [q, search] = useState('');
  const [row, edit] = useState<Entry | null>(null);
  const [err, setErr] = useState('');
  const refresh = () => { setErr(''); load(v => v + 1); };

  useEffect(() => {
    let active = true;
    Promise.all([api<Catalog>('admin/catalog'), api<AdminUser[]>('admin/users')])
      .then(([c, u]) => {
        if (active) {
          setData(c);
          setUsers(u);
        }
      })
      .catch(e => { if (active) setErr(message(e)); });
    return () => { active = false; };
  }, [version]);

  async function remove(id: number) {
    if (!confirm(t('Delete this item?'))) return;
    try {
      await api('admin/' + tab + '/' + id, 'DELETE');
      edit(null);
      refresh();
    } catch (e) {
      setErr(message(e));
    }
  }

  async function change(u: AdminUser) {
    if (!confirm(t('Change role?') + ' ' + u.email)) return;
    try {
      await api('admin/users/' + u.id, 'PUT', { role: u.role === 'admin' ? 'customer' : 'admin' });
      refresh();
    } catch (e) {
      setErr(message(e));
    }
  }

  function open(item: Entry) {
    edit(item);
    setErr('');
    window.scrollTo(0, 0);
  }

  function matches(value: string) {
    return value.toLowerCase().includes(q.trim().toLowerCase());
  }

  const items = data?.movies.map(m => ({
    id: m.id,
    title: m[lang],
    detail: splitGenres(m.genre).map(g => t(g)).join(' · ') + ' · ' + m.minutes + ' ' + t('min'),
    entry: m
  })) || [];

  const list: { id: number; title: string; detail: string; entry: Entry }[] = !data ? [] : tab === 'movies' ? items : tab === 'cinemas' ?
    data.cinemas.map(c => ({ id: c.id, title: c.name, detail: c.address, entry: c })) :
    data.screenings.map(s => {
      const movie = data.movies.find(m => m.id === s.movie_id);
      const cinema = data.cinemas.find(c => c.id === s.cinema_id);
      return {
        id: s.id,
        title: `${movie?.[lang] ?? '#' + s.movie_id} · ${cinema?.name ?? '#' + s.cinema_id}`,
        detail: [s.starts.slice(0, 10), day(s.starts), time(s.starts), t('Hall') + ' ' + s.hall, s.audio.toUpperCase(), price(s.price), t('Free') + ' ' + s.free].join(' · '),
        entry: s
      };
    });

  const filtered = list.filter(v => matches(v.title + ' ' + v.detail));

  return (
    <section>
      <h1>{t('Admin panel')}</h1>
      <div className="datebar">
        {tabs.map(k => (
          <button
            key={k}
            className={k === tab ? 'chosen' : ''}
            onClick={() => { setTab(k); edit(null); search(''); refresh(); }}
          >
            {t(k)}
          </button>
        ))}
      </div>
      {err && <p role="alert">{t(err)}</p>}
      {data && (tab === 'bookings' ? <Tickets admin /> : (
        <>
          {tab !== 'users' && row && (
            <Editor key={row.id || 'new'} row={row} data={data} kind={tab} close={() => edit(null)} refresh={refresh} />
          )}
          <div className="between">
            <input
              className="filter"
              type="search"
              placeholder={t('Search')}
              aria-label={t('Search')}
              value={q}
              onChange={e => search(e.target.value)}
            />
            {tab !== 'users' && (
              <button className="cta" onClick={() => open({})}>
                <Plus size={17} />{t('Add')}
              </button>
            )}
          </div>
          {tab === 'users' ? users.filter(u => matches(u.email + ' ' + u.name)).map(u => (
            <div className="record" key={u.id}>
              <div>
                <b>{u.name}</b>
                <p>
                  {u.email} · {t(u.role)}
                  {typeof u.cashback === 'number' ? ` · ${u.cashback.toLocaleString()} KZT cashback` : ''}
                </p>
              </div>
              {u.id !== user.id && u.email !== 'admin@kesh.local' && (
                <button className="sub" onClick={() => change(u)}>
                  {t(u.role === 'admin' ? 'Make customer' : 'Make admin')}
                </button>
              )}
            </div>
          )) : filtered.length ? filtered.map(item => (
            <div className="record" key={item.id}>
              <div><b>{item.title}</b><p>{item.detail}</p></div>
              <button className="sub" onClick={() => open(item.entry)}><PenLine size={16} />{t('Edit')}</button>
              <button aria-label={t('Delete')} className="quiet" onClick={() => remove(item.id)}><Trash2 size={18} /></button>
            </div>
          )) : <p>{t('No results')}</p>}
        </>
      ))}
    </section>
  );
}