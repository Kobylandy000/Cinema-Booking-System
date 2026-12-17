import {useEffect,useState} from 'react';
import {Ticket,UserRound,Clapperboard,TicketCheck,Settings2} from 'lucide-react';
import {useRoute} from './hooks/useRoute';
import {useI18n} from './i18n';
import {api,message} from './lib/bookingApi';
import type {User} from './types/ticketing';
import LanguageSwitcher from './components/LanguageSwitcher';
import Account from './components/Account';
import Catalog from './components/Catalog';
import Tickets from './components/Tickets';
import Admin from './components/Admin';

export default function App(){
  const {t,lang}=useI18n();
  const route=useRoute(), name=route.name;
  const [user,setUser]=useState<User|null|undefined>(), [error,setError]=useState('');
  const [back,setBack]=useState('#/');
  useEffect(()=>{
    let active=true;
    api<User|null>('me').then(u=>{if(active)setUser(u)}).catch(e=>setError(message(e)));
    const expired=()=>{setUser(null);location.hash='#/login'};
    window.addEventListener('expired',expired);
    return ()=>{active=false;window.removeEventListener('expired',expired)}
  },[]);
  useEffect(()=>{document.title='Qatar Cinema · '+t('Movies')},[lang,t]);
  useEffect(()=>{if(name!=='login'&&name!=='register')setBack(location.hash||'#/')},[name,route]);
  const signIn=!user&&['login','register','profile','bookings','admin'].includes(name);
  const profile=user&&['login','register','profile'].includes(name);
  return <>
    <header><nav className="wrap">
      <a className="brand" href="#/"><Ticket size={32} strokeWidth={2.6}/><span>Qatar <em>Cinema</em></span></a>
      <div className="links">
        <a href="#/" className={name==='home'||name==='movie'?'active':''}><Clapperboard size={17}/>{t('Movies')}</a>
        <a href="#/bookings" className={name==='bookings'?'active':''}><TicketCheck size={18}/>{t('My tickets')}</a>
        {user?.role==='admin'&&<a href="#/admin" className={name==='admin'?'active':''}><Settings2 size={17}/>{t('Admin')}</a>}
      </div>
      <LanguageSwitcher/>
      <a className="sub accountLink" href={user?'#/profile':'#/login'}><UserRound size={17}/><span>{t(user?'Profile':'Sign in')}</span></a>
    </nav></header>
    <main className="wrap">
      {error?<p role="alert">{t(error)}</p>:user===undefined?<p>{t('Loading…')}</p>:
       signIn||profile?<Account key={name} user={user} setUser={setUser} mode={profile?'profile':name==='register'?'register':'login'} back={back}/>:
       route.name==='bookings'?<Tickets code={route.id}/>:
       name==='admin'&&user?(user.role==='admin'?<Admin user={user}/>:<h2>{t('Access denied')}</h2>):
       <Catalog key={route.name==='movie'?route.id:'home'} user={user}
          mid={route.name==='movie'?Number(route.id):0} sid={route.name==='movie'?Number(route.sid):0}/>}
    </main>
    <footer className="wrap between"><b>Qatar Cinema</b><span>{t('Local demo · No real payments')}</span></footer>
  </>
}
