import { Check, ChevronDown, Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LANGS, t, useI18n } from '@/i18n';

/** Header menu: Қазақша / Русский / English. The choice is remembered in this browser. */
export default function LanguageSwitcher() {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[2];

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return <div ref={box} className="language">
    <button className="quiet" aria-expanded={open} aria-label={t('Language')} onClick={()=>setOpen(!open)}>
      <Globe size={17}/>{current.code.toUpperCase()}<ChevronDown size={14}/>
    </button>
    {open&&<div className="languages panel">{LANGS.map(l=>
      <button key={l.code} lang={l.code} aria-pressed={l.code===lang}
        onClick={()=>{setLang(l.code);setOpen(false)}}>{l.name}{l.code===lang&&<Check size={16}/>}</button>
    )}</div>}
  </div>
}
