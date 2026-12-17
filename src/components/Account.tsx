import {useState, type FormEvent} from 'react';
import {useI18n} from '@/i18n';
import {api,message} from '@/lib/bookingApi';
import type {User} from '@/types/ticketing';
import {ArrowRight, UserRound} from 'lucide-react';
import Art from './Art';

type Props={user:User|null; setUser:(u:User|null)=>void; mode:'login'|'register'|'profile'; back:string};
export default function Account({user,setUser,mode,back}:Props){
  const {t}=useI18n();
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
  const profile=mode==='profile', register=mode==='register';
  const title=profile?'Profile':register?'Create account':'Sign in';

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=e.currentTarget;
    setBusy(true);setError('');setSaved(false);
    try{
      const data=Object.fromEntries(new FormData(form));
      const result=await api<User>(profile?'me':mode,profile?'PUT':'POST',data);
      setUser(result);
      if(profile){form.reset();setSaved(true)}
      else location.hash=back;
    }catch(ex){setError(message(ex))}finally{setBusy(false)}
  }
  async function logout(){
    try{await api('logout','POST');setUser(null);location.hash='#/'}
    catch(ex){setError(message(ex))}
  }
  return <section className="account panel">
    <div className="side"><Art id={profile?2:0}/></div>
    <form onSubmit={submit} onChange={()=>setSaved(false)}>
      <UserRound className="accent" size={34}/><h1>{t(title)}</h1>
      {profile&&<p>{user?.email} · {t(user?.role||'customer')}</p>}
      {mode!=='login'&&<label>{t('Name')}<input required name="name" defaultValue={user?.name} maxLength={50} autoComplete="name"/></label>}
      {!profile&&<label>{t('Email')}<input required name="email" type="email" maxLength={160} autoComplete="email"/></label>}
      {profile&&<label>{t('Current password')}<input name="old" type="password" autoComplete="current-password" placeholder={t('Only to change password')}/></label>}
      <label>{t(profile?'New password':'Password')}<input name="password" minLength={8} maxLength={128} type="password" required={!profile} placeholder={t('Use 8 to 128 characters')} autoComplete={mode==='login'?'current-password':'new-password'}/></label>
      {error&&<p role="alert">{t(error)}</p>}{saved&&<p role="status">{t('Saved')}</p>}
      <button className="cta full" disabled={busy}>{t(profile?'Save':title)}<ArrowRight size={17}/></button>
      {profile?<button type="button" className="sub full" onClick={logout}>{t('Sign out')}</button>:
      <a className="accent" href={register?'#/login':'#/register'}>{t(register?'Sign in':'Create account')}</a>}
    </form>
  </section>
}
