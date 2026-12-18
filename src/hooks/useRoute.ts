import {useEffect,useState} from 'react';
type Route = {name:'home'|'terms'|'privacy'|'admin'|'register'|'login'|'profile'} | {name:'movie'|'bookings'; id:string; sid?:string};
function parseHash(hash:string):Route{
  const [,name,id,sid]=hash.split('/');
  switch(name){
    case 'terms':case 'privacy':case 'admin':case 'register':case 'login':case 'profile':return {name};
    case 'movie':case 'bookings':return {name,id,sid};
    default:return {name:'home'};
  }
}
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => {
      const next=parseHash(window.location.hash);
      setRoute(next);
      if(next.name!=='movie'||route.name!=='movie'||next.id!==route.id)window.scrollTo(0,0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [route]);

  return route;
}
