import {useState,useEffect} from 'react';
import type {Ticket} from '@/types/ticketing';
import {api,day,time,price,message} from '@/lib/bookingApi';
import {useI18n} from '@/i18n';
import Art from './Art';
import {Printer,CheckCircle2} from 'lucide-react';

export default function Tickets({admin=false,code=''}:{admin?:boolean;code?:string}){
  const {lang,t}=useI18n();
  const [rows,setRows]=useState<Ticket[]|null>(null),[error,setError]=useState('');
  const [q,setQ]=useState(''), [version,refresh]=useState(0);
  useEffect(()=>{
    let active=true;
    api<Ticket[]>(admin?'admin/bookings':'bookings').then(data=>{if(active)setRows(data)})
      .catch(e=>{if(active)setError(message(e))});
    return ()=>{active=false}
  },[version,admin]);
  async function cancel(b:Ticket){
    if(!confirm(t('Cancel this booking?')+' '+b.code))return;
    try{await api('bookings/'+b.id+'/cancel','POST');setError('');refresh(v=>v+1)}
    catch(ex){setError(message(ex))}
  }
  const filtered=rows?.filter(r=>[r.code,r.email,r.name,r.en,r.kk,r.ru].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  return <section>
    {!admin&&<h1>{t('My tickets')}</h1>}
    {rows?.some(b=>b.code===code&&!b.cancelled)&&<p className="success"><CheckCircle2 size={19}/>{t('Booking confirmed')} · {code}</p>}
    {error&&<p role="alert">{t(error)}</p>}
    {!!rows?.length&&<input className="filter" type="search" placeholder={t('Search tickets')} aria-label={t('Search tickets')} value={q} onChange={e=>setQ(e.target.value)}/>}
    {!rows&&!error&&<p>{t('Loading…')}</p>}
    {filtered?.length===0&&<div className="empty"><h2>{t(q?'No results':'No tickets yet')}</h2><a className="accent" href="#/">{t('Movies')}</a></div>}
    {filtered?.map(b=><article key={b.id} className={'ticket panel '+(b.cancelled?'void':'')}>
      <div className="thumbnail"><Art id={b.art}/></div>
      <div className="ticketbody">
        <strong className="accent">{t(b.cancelled?'Cancelled':b.upcoming?'Confirmed':'Past')} · {b.code}</strong>
        <h2>{b[lang]}</h2>
        <div>{day(b.starts)} · {time(b.starts)} · {b.audio.toUpperCase()} · {b.name} · {t('Hall')} {b.hall}</div>
        <p>{b.address}{admin?' · '+b.email:''}</p>
        <b>{t('Seats')} {b.seats} · {price(b.total)}</b>
      </div>
      {!b.cancelled&&<div className="actions">
        <button className="sub" onClick={e=>{
          const target=e.currentTarget.closest('article')!;
          target.classList.add('print'); window.print();target.classList.remove('print')
        }}><Printer size={17}/>{t('Print ticket')}</button>
        {!!b.upcoming&&<button className="quiet" onClick={()=>cancel(b)}>{t('Cancel booking')}</button>}
      </div>}
    </article>)}
  </section>
}
