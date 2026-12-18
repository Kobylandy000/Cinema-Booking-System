import films from '../media.json';
import {useState} from 'react';
import {useI18n} from '@/i18n';
export default function Art({id,wide=false}:{id:number;wide?:boolean}){
  const {lang}=useI18n();
  const [failed,setFailed]=useState('');
  const film=films[id-6];
  const src='/artwork/'+(id-6)+'/'+(wide?'background':'poster?v=2');
  if(film)return <div aria-hidden="true" key={src} className="art cinemaArt">
    <span>{film[lang]} · {film.year}</span>
    {failed!==src&&<img key={src} src={src} loading={wide?'eager':'lazy'} alt="" onLoad={({currentTarget:img})=>{
      if(wide)return;
      const ratio=img.naturalWidth/img.naturalHeight;
      if(ratio<0.55||ratio>0.81){setFailed(src);return;}
      img.parentElement?.style.setProperty('--poster','url("'+src+'")');
    }} onError={()=>setFailed(src)}/>}
  </div>
  return <div className="art" aria-hidden="true"><div className="still" style={{
    backgroundPosition: (id%2?'99.72%':'0.28%')+' '+[0.32,49.9,99.53][Math.floor(id/2)]+'%'
  }}/></div>
}
