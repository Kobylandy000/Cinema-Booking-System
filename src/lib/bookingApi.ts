import type {Seat} from '@/types/ticketing';
import {intlLocale} from '@/i18n';

export async function api<T>(path:string, method='GET', payload?:unknown):Promise<T> {
  const r=await fetch('/api/'+path,{
    method, headers:{'Content-Type':'application/json','X-Cinema':'1'},
    body:payload===undefined ? undefined : JSON.stringify(payload),
    cache:'no-store'
  }).catch(()=>{throw new Error('Server unavailable')});
  const json=await r.json().catch(()=>{throw new Error('Server unavailable')});
  if(!r.ok) {
    if(r.status===401 && path!=='login') window.dispatchEvent(new Event('expired'));
    throw new Error(json.error||'Server unavailable');
  }
  return json;
}
export const fetchTierSeats=(id:number)=>api<Seat[]>('screenings/'+id+'/seats');
export const price=(n:number)=>n.toLocaleString('ru-RU')+' ₸';
export const day=(stamp:string)=>new Date(stamp.slice(0,10)+'T12:00').toLocaleDateString(intlLocale(),{day:'numeric',month:'short',weekday:'short'});
export const time=(stamp:string)=>stamp.slice(11,16);
export const message=(err:unknown)=>err instanceof Error?err.message:'Server unavailable';
