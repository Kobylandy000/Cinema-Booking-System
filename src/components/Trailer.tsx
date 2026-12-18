import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Play,X,ExternalLink} from 'lucide-react';
import {useI18n} from '@/i18n';
import films from '../media.json';

export default function Trailer({art}:{art:number}){
  const {lang}=useI18n();
  const film=films[art-6];
  const dialog=useRef<HTMLDialogElement>(null);
  const [open,setOpen]=useState(false);
  const [rating,setRating]=useState('');
  useEffect(()=>{
    if(!film)return;
    const ctrl=new AbortController();
    fetch('/film-info/'+(art-6),{signal:ctrl.signal}).then(r=>r.json()).then(r=>setRating(r.rating)).catch(()=>{});
    return ()=>ctrl.abort();
  },[art,film]);
  useEffect(()=>{if(open)dialog.current?.showModal()},[open]);
  if(!film)return null;
  const label={en:'Watch trailer',kk:'Трейлерді көру',ru:'Смотреть трейлер'}[lang];
  const external={en:'Open on YouTube',kk:'YouTube-та ашу',ru:'Открыть на YouTube'}[lang];
  const close={en:'Close',kk:'Жабу',ru:'Закрыть'}[lang];
  const link='https://www.youtube.com/watch?v='+film.video;
  return <div className="trailerLine">
    <button className="sub" onClick={()=>setOpen(true)}><Play size={16}/>{label}</button>
    <a href={'https://www.imdb.com/title/'+film.imdb+'/'} target="_blank" rel="noreferrer">IMDb {rating&&'★ '+rating}<ExternalLink size={13}/></a>
    {open&&createPortal(<dialog className="movieDialog" ref={dialog} onClose={()=>setOpen(false)}
      onClick={e=>{if(e.target===dialog.current)dialog.current.close()}} aria-label={label}>
      <div><div className="between"><b>{film[lang]} ({film.year})</b><button aria-label={close} onClick={()=>dialog.current?.close()}><X/></button></div>
      <iframe title={label} src={'https://www.youtube-nocookie.com/embed/'+film.video+'?autoplay=1&rel=0'} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
      <a target="_blank" rel="noreferrer" href={link}>{external}<ExternalLink size={16}/></a></div>
    </dialog>,document.body)}
  </div>
}
