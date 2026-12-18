import { useEffect, useState } from 'react';
import { UserRound, Clapperboard, TicketCheck, Settings2, Sun, Moon, Mail, MapPin } from 'lucide-react';
import { useRoute } from './hooks/useRoute';
import { useI18n } from './i18n';
import { api, message } from './lib/bookingApi';
import type { User } from './types/ticketing';
import LanguageSwitcher from './components/LanguageSwitcher';
import Account from './components/Account';
import Catalog from './components/Catalog';
import Tickets from './components/Tickets';
import Admin from './components/Admin';

export function KeshLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0A192F" />
      <path
        d="M10 8V24M10 16L21 8M14 13L22 24"
        stroke="#00E5FF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="8" r="2" fill="#D4AF37" />
    </svg>
  );
}

export default function App() {
  const { t, lang } = useI18n();
  const route = useRoute(), name = route.name;
  const [user, setUser] = useState<User | null | undefined>(), [error, setError] = useState('');
  const [back, setBack] = useState('#/');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('kesh-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('kesh-theme', theme);
    } catch {
      /* Storage unavailable */
    }
  }, [theme]);

  useEffect(() => {
    let active = true;
    const loadMe = () => {
      api<User | null>('me')
        .then(u => { if (active) setUser(u); })
        .catch(e => { if (active) setError(message(e)); });
    };
    loadMe();
    const expired = () => { setUser(null); location.hash = '#/login'; };
    window.addEventListener('expired', expired);
    window.addEventListener('kesh:user-updated', loadMe);
    return () => {
      active = false;
      window.removeEventListener('expired', expired);
      window.removeEventListener('kesh:user-updated', loadMe);
    };
  }, []);

  useEffect(() => { document.title = 'Kesh · ' + t('Movies'); }, [lang, t]);
  useEffect(() => { if (name !== 'login' && name !== 'register') setBack(location.hash || '#/'); }, [name, route]);

  const signIn = !user && ['login', 'register', 'profile', 'admin'].includes(name);
  const profile = user && ['login', 'register', 'profile'].includes(name);

  return <>
    <style>{`
      html[data-theme="light"] {
        color-scheme: light;
        background: #f4f7fb;
        color: #0A192F;
      }

      html[data-theme="light"] body {
        background:
          radial-gradient(900px 420px at 15% -5%, rgba(0, 180, 216, 0.14), transparent 65%),
          radial-gradient(700px 360px at 88% 0%, rgba(212, 175, 55, 0.13), transparent 60%),
          linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%) !important;
        color: #0A192F !important;
      }

      html[data-theme="light"] header {
        background: rgba(255, 255, 255, 0.86) !important;
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border-bottom: 1px solid rgba(10, 25, 47, 0.08) !important;
        box-shadow: 0 4px 20px rgba(10, 25, 47, 0.04);
      }

      html[data-theme="light"] .brand {
        color: #0A192F !important;
      }

      html[data-theme="light"] .links a {
        color: #334155 !important;
      }

      html[data-theme="light"] .links a.active,
      html[data-theme="light"] .links a:hover {
        color: #0284c7 !important;
        border-color: #0284c7 !important;
      }

      html[data-theme="light"] h1,
      html[data-theme="light"] h2,
      html[data-theme="light"] h3,
      html[data-theme="light"] strong,
      html[data-theme="light"] b {
        color: #0A192F;
      }

      html[data-theme="light"] p,
      html[data-theme="light"] small,
      html[data-theme="light"] label {
        color: #334155;
      }

      html[data-theme="light"] .panel,
      html[data-theme="light"] .genre-dropdown,
      html[data-theme="light"] .ticket-popup,
      html[data-theme="light"] .qr-modal,
      html[data-theme="light"] .venue,
      html[data-theme="light"] .record,
      html[data-theme="light"] .cinema-schedule-row {
        background: #ffffff !important;
        color: #0A192F !important;
        border: 1px solid rgba(15, 23, 42, 0.1) !important;
        box-shadow: 0 10px 28px rgba(10, 25, 47, 0.06) !important;
      }

      html[data-theme="light"] input,
      html[data-theme="light"] select,
      html[data-theme="light"] textarea,
      html[data-theme="light"] .search,
      html[data-theme="light"] .genre-filter-button {
        background: #ffffff !important;
        color: #0A192F !important;
        border: 1px solid rgba(15, 23, 42, 0.18) !important;
        box-shadow: 0 1px 2px rgba(10, 25, 47, 0.04);
      }

      html[data-theme="light"] input::placeholder,
      html[data-theme="light"] textarea::placeholder {
        color: #64748b !important;
      }

      html[data-theme="light"] .search input {
        border: none !important;
        box-shadow: none !important;
        background: transparent !important;
      }

      html[data-theme="light"] .genre-checkbox:hover {
        background: rgba(2, 132, 199, 0.08) !important;
      }

      html[data-theme="light"] .sub,
      html[data-theme="light"] .accountLink,
      html[data-theme="light"] .chip {
        background: #ffffff !important;
        color: #0A192F !important;
        border: 1px solid rgba(10, 25, 47, 0.16) !important;
      }

      html[data-theme="light"] .sub:hover,
      html[data-theme="light"] .accountLink:hover,
      html[data-theme="light"] .chip:hover {
        border-color: #0284c7 !important;
        color: #0284c7 !important;
      }

      html[data-theme="light"] .cta {
        background: linear-gradient(135deg, #0A192F 0%, #0284c7 100%) !important;
        color: #ffffff !important;
        border: none !important;
        box-shadow: 0 8px 20px rgba(2, 132, 199, 0.25) !important;
      }

      html[data-theme="light"] .cta:hover {
        filter: brightness(1.06);
      }

      html[data-theme="light"] .accent,
      html[data-theme="light"] .reset {
        color: #0284c7 !important;
      }

      html[data-theme="light"] .badge,
      html[data-theme="light"] .age,
      html[data-theme="light"] .hall-movie-tags span,
      html[data-theme="light"] .schedule-movie-badges span,
      html[data-theme="light"] .checkout-language,
      html[data-theme="light"] .checkout-age {
        background: rgba(2, 132, 199, 0.1) !important;
        color: #0369a1 !important;
        border: 1px solid rgba(2, 132, 199, 0.25) !important;
      }

      html[data-theme="light"] .datebar button {
        background: #ffffff !important;
        color: #334155 !important;
        border: 1px solid rgba(15, 23, 42, 0.14) !important;
      }

      html[data-theme="light"] .datebar button.chosen,
      html[data-theme="light"] .cinema-date-button.selected-date {
        background: #0A192F !important;
        color: #00E5FF !important;
        border-color: #0A192F !important;
      }

      html[data-theme="light"] .quiet {
        color: #475569 !important;
      }

      html[data-theme="light"] footer {
        border-top-color: rgba(15, 23, 42, 0.1) !important;
      }
    `}</style>

    <header><nav className="wrap">
      <a className="brand" href="#/">
        <KeshLogo size={32} />
        <span>Kesh</span>
      </a>
      <div className="links">
        <a href="#/" className={name === 'home' || name === 'movie' ? 'active' : ''}>
          <Clapperboard size={17} />{t('Movies')}
        </a>
        <a href="#/bookings" className={name === 'bookings' ? 'active' : ''}>
          <TicketCheck size={18} />{t('My tickets')}
        </a>
        {user?.role === 'admin' && (
          <a href="#/admin" className={name === 'admin' ? 'active' : ''}>
            <Settings2 size={17} />{t('Admin')}
          </a>
        )}
      </div>

      <button
        type="button"
        className="sub"
        onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
        aria-label={theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme')}
        title={theme === 'dark' ? t('Light theme') : t('Dark theme')}
        style={{ padding: '0.45rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
      >
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>

      <LanguageSwitcher />
      <a className="sub accountLink" href={user ? '#/profile' : '#/login'}>
        <UserRound size={17} />
        <span>{t(user ? 'Profile' : 'Sign in')}</span>
      </a>
    </nav></header>

    <main className="wrap">
      {error ? <p role="alert">{t(error)}</p> : user === undefined ? <p>{t('Loading…')}</p> :
        name === 'terms' || name === 'privacy' ? (
          <article className="panel" style={{maxWidth: 760, margin: '2rem auto', padding: 'clamp(1rem,4vw,2.5rem)', lineHeight: 1.65}}>
            <h1>{t(name === 'terms' ? 'Terms & Conditions' : 'Privacy Policy')}</h1>
            {(name === 'terms' ? [
              'This student project simulates cinema bookings. Tickets are not valid at real cinemas. Use test details only. No money is transferred.',
              'Choose up to eight seats per booking. Cancel before the screening starts. Guests need their booking code and email.',
              'Members earn 10% of the amount paid. Cancellation reverses rewards and returns spent bonuses. Future rewards first cover any shortfall.'
            ] : [
              'The local database stores account names, email addresses, password hashes, bookings and bonus history. Administrators can manage bookings.',
              'The browser stores a session cookie and your language and theme preferences. The demo does not store card numbers or CVC codes.',
              'Optional email delivery sends ticket details through the configured mail server. External trailers and images may connect to other sites.'
            ]).map(line => <p key={line}>{t(line)}</p>)}
            <a href="#/" className="accent">{t('Movies')}</a>
          </article>
        ) : signIn || profile ? (
          <Account
            key={name}
            user={user}
            setUser={setUser}
            mode={profile ? 'profile' : name === 'register' ? 'register' : 'login'}
            back={back}
          />
        ) : route.name === 'bookings' ? (
          <Tickets code={route.id} user={user} />
        ) : name === 'admin' && user ? (
          user.role === 'admin' ? <Admin user={user} /> : <h2>{t('Access denied')}</h2>
        ) : (
          <Catalog
            key={route.name === 'movie' ? route.id : 'home'}
            user={user}
            mid={route.name === 'movie' ? Number(route.id) : 0}
            sid={route.name === 'movie' ? Number(route.sid) : 0}
          />
        )}
    </main>

    <footer
      className="wrap"
      style={{
        borderTop: '1px solid rgba(148, 163, 184, 0.2)',
        marginTop: '3rem',
        paddingTop: '1.75rem',
        paddingBottom: '2rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem'
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1.5rem'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <KeshLogo size={26} />
            <b style={{ fontSize: '1.1rem', letterSpacing: '0.02em' }}>Kesh</b>
          </div>
          <span style={{ fontSize: '0.88rem', opacity: 0.78 }}>
            {t('Cinema tickets, reimagined.')}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', opacity: 0.7 }}>
            <MapPin size={13} /> {t('Almaty, Kazakhstan')}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2rem', fontSize: '0.86rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <b style={{ opacity: 0.9 }}>{t('Contact Kesh')}</b>
            <a href="mailto:support@kesh.local" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', opacity: 0.78 }}>
              <Mail size={13} /> support@kesh.local
            </a>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <b style={{ opacity: 0.9 }}>{t('Explore')}</b>
            <a href="#/" style={{ opacity: 0.78 }}>{t('Movies')}</a>
            <a href="#/bookings" style={{ opacity: 0.78 }}>{t('My tickets')}</a>
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          paddingTop: '1rem',
          borderTop: '1px solid rgba(148, 163, 184, 0.14)',
          fontSize: '0.8rem',
          opacity: 0.72
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          <a href="#/terms" style={{ textDecoration: 'none' }}>{t('Terms & Conditions')}</a>
          <a href="#/privacy" style={{ textDecoration: 'none' }}>{t('Privacy Policy')}</a>
        </div>
        <span>© Kesh 2026. {t('All rights reserved.')}</span>
      </div>
    </footer>
  </>;
}