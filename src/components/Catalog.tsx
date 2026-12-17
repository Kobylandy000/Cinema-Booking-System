import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Clock,MapPin,Search,Ticket} from 'lucide-react';
import {useI18n} from '@/i18n';
import {api,day,time,price,message} from '@/lib/bookingApi';
import type {Movie,Screening,Catalog as Data,User} from '@/types/ticketing';
import Art from './Art';
import SeatPicker from './SeatPicker';

function Meta({movie:m}:{movie:Movie}){
  const {t}=useI18n();
  return <div className="meta"><span>{t(m.genre)}</span><i/><Clock size={14}/>{m.minutes} {t('min')}<i/><span className="age">{m.age}+</span></div>
}

function Featured({movies}:{movies:Movie[]}){
  const {t,lang}=useI18n();
  const [slide,go]=useState(0);
  const m=movies[slide%movies.length];
  if(!m)return null;
  return <section className="hero">
    <Art id={m.art}/>
    <div className="copy">
      <div className="kicker">{t('Featured film')}</div>
      <h1>{m[lang]}</h1><Meta movie={m}/>
      <a href={'#/movie/'+m.id} className="cta"><Ticket size={19}/>{t('Book tickets')}</a>
    </div>
    {movies.length>1&&<div className="pager">
      <div className="dots">{movies.map((f,i)=><button key={f.id} aria-label={f[lang]} aria-pressed={i===slide%movies.length} onClick={()=>go(i)}/>)}</div>
      <button aria-label={t('Previous')} onClick={()=>go((slide+movies.length-1)%movies.length)}><ChevronLeft/></button>
      <button aria-label={t('Next')} onClick={()=>go((slide+1)%movies.length)}><ChevronRight/></button>
    </div>}
  </section>
}

export function Browse({data,initialQuery=''}:{data:Data;initialQuery?:string}){
  const {t,lang}=useI18n();
  const [q,search]=useState(initialQuery),[venue,choose]=useState(0),[date,setDate]=useState('');
  const query=q.trim().toLowerCase();
  const days=[...new Set(data.screenings.map(s=>s.starts.slice(0,10)))];
  const results=data.movies.map(m=>{
    const title=[m.en,m.kk,m.ru,m.genre,t(m.genre)].some(v=>v.toLowerCase().includes(query));
    const shows=data.screenings.filter(s=>{
      if(s.movie_id!==m.id||!s.starts.startsWith(date)||(venue&&venue!==s.cinema_id))return false;
      const c=data.cinemas.find(c=>c.id===s.cinema_id)!;
      return title||c.name.toLowerCase().includes(query)||time(s.starts).includes(query)||s.starts.slice(0,10)===query
    });
    return {m,shows}
  }).filter(r=>r.shows.length);
  const filtered=!!(query||date||venue);
  return <>
    {!filtered&&<Featured movies={results.map(r=>r.m).slice(0,6)}/>}
    <div className="toolbar">
      <h2>{t(filtered?'Search results':'Now showing')} <small>{results.length}</small></h2>
      <div className="search"><Search size={19}/><input type="search" placeholder={t('Movie, cinema or time')} aria-label={t('Search')} value={q} onChange={e=>search(e.target.value)}/></div>
      <select aria-label={t('Cinema')} value={venue} onChange={e=>choose(+e.target.value)}>
        <option value="0">{t('All cinemas')}</option>{data.cinemas.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select aria-label={t('Date')} value={date} onChange={e=>setDate(e.target.value)}>
        <option value="">{t('All dates')}</option>{days.map(d=><option key={d} value={d}>{day(d)}</option>)}
      </select>
    </div>
    {filtered&&<button className="accent reset" onClick={()=>{choose(0);search('');setDate('')}}>{t('Clear filters')}</button>}
    {results.length===0&&<p className="empty">{t('No results')}</p>}
    <div className="cards">
      {results.map(({m,shows})=>{
        const first=shows[0].starts.slice(0,10);
        const shown=shows.filter(s=>s.starts.startsWith(first)).slice(0,4);
        return <article key={m.id} className="film">
          <a className="filmInfo" href={'#/movie/'+m.id+'/'+shows[0].id}>
            <div className="cover"><Art id={m.art}/></div>
            <div className="between"><h3>{m[lang]}</h3><ArrowRight size={20}/></div>
            <Meta movie={m}/>
          </a>
          <p>{first===data.now.slice(0,10)?t('Today'):day(first)} · {t('From')} {price(Math.min(...shows.map(s=>s.price)))}</p>
          <div className="times">{shown.map(s=><a key={s.id} className="chip" href={'#/movie/'+m.id+'/'+s.id}>
            {time(s.starts)} <small>{s.audio.toUpperCase()}</small>
          </a>)}</div>
        </article>
      })}
    </div>
  </>
}

function Reserve({show,user}:{show:Screening;user:User|null}){
  const {t}=useI18n();
  const draft='draft-'+show.id;
  const [seats,setSeats]=useState<string[]>(()=>{
    try{return JSON.parse(sessionStorage.getItem(draft)||'[]')}catch{return []}
  }),[busy,setBusy]=useState(false),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{if(user)try{sessionStorage.removeItem(draft)}catch{/* Storage disabled */}},[user,draft]);
  async function submit(){
    if(!user){
      try{sessionStorage.setItem(draft,JSON.stringify(seats))}catch{/* Storage disabled */}
      location.hash='#/login';return
    }
    setBusy(true);setError('');
    try{
      const res=await api<{code:string}>('bookings','POST',{...show,screening_id:show.id,seats});
      location.hash='#/bookings/'+res.code;
    }catch(e){setError(message(e));setReload(n=>n+1)}finally{setBusy(false)}
  }
  return <>
    <SeatPicker tier={show} selectedIds={seats} onChange={setSeats} maxSeats={8} reloadKey={reload}/>
    <aside className="summary panel">
      <h3>{t('Your booking')}</h3>
      <p>{day(show.starts)} · {time(show.starts)}</p>
      <div>{t('Hall')} {show.hall} · {show.audio.toUpperCase()}</div>
      <p>{t('Seats')} · {seats.join(', ')||'–'}</p>
      <hr/>
      <div className="between"><span>{price(show.price)} × {seats.length}</span><h3>{price(show.price*seats.length)}</h3></div>
      {error&&<p role="alert">{t(error)}</p>}
      <button className="cta full" onClick={submit} disabled={busy||!!user&&!seats.length}>{t(user?'Confirm booking':'Sign in to book')}<ArrowRight size={17}/></button>
      <small>{t('Local demo · No real payments')}</small>
    </aside>
  </>
}

export function Detail({data,mid,sid,user}:Props&{data:Data}){
  const {t,lang}=useI18n();
  const m=data.movies.find(m=>m.id===mid);
  const shows=data.screenings.filter(s=>s.movie_id===mid);
  const s=shows.find(s=>s.id===sid)||shows[0];
  if(!m||!s)return <div className="empty"><p>{t('No screenings')}</p><a href="#/">{t('Movies')}</a></div>;
  const date=s.starts.slice(0,10);
  const dates=[...new Set(shows.map(v=>v.starts.slice(0,10)))];
  const href=(id:number)=>'#/movie/'+mid+'/'+id;
  return <>
    <a className="back" href="#/"><ArrowLeft size={18}/>{t('Movies')}</a>
    <section className="details">
      <div className="cover"><Art id={m.art}/></div>
      <div><h1>{m[lang]}</h1><Meta movie={m}/><p>{m[`plot_${lang}`]}</p></div>
    </section>
    <div className="datebar">{dates.map(d=><a key={d} className={date===d?'chosen':''} href={href(shows.find(v=>v.starts.startsWith(d))!.id)}>{day(d)}</a>)}</div>
    <div className="schedule">
      {data.cinemas.map(c=>{
        const list=shows.filter(v=>v.cinema_id===c.id&&v.starts.startsWith(date));
        return list.length?<div key={c.id} className="venue">
          <div><b><MapPin size={16}/> {c.name}</b><p>{c.address}</p></div>
          <div className="times">{list.map(v=><a className={'chip '+(s.id===v.id?'chosen':'')} key={v.id} href={href(v.id)}>
            {time(v.starts)} · {v.audio.toUpperCase()} · {price(v.price)} · {t('Hall')} {v.hall}
          </a>)}</div>
        </div>:null
      })}
    </div>
    <div className="booking"><Reserve key={s.id} show={s} user={user}/></div>
  </>
}
type Props={user:User|null;mid:number;sid:number};
export default function Catalog(props:Props){
  const {t}=useI18n();
  const [data,setData]=useState<Data>(),[err,setErr]=useState('');
  useEffect(()=>{
    let active=true;
    api<Data>('catalog').then(d=>{if(active)setData(d)}).catch(e=>setErr(message(e)));
    return ()=>{active=false}
  },[]);
  if(err)return <p role="alert">{t(err)}</p>;
  if(!data)return <p>{t('Loading…')}</p>;
  return props.mid?<Detail data={data} {...props}/>:<Browse data={data}/>
}
