import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '@/i18n';
import { api, message } from '@/lib/bookingApi';
import type { User } from '@/types/ticketing';
import { ArrowRight, Check, UserRound, Wallet, X, Sparkles, History } from 'lucide-react';

type CashbackEntry = {
  id: number;
  booking_id: number | null;
  amount: number;
  kind: 'earn' | 'spend' | 'reverse' | 'refund';
  note: string;
  created: string;
};

type Props = {
  user: User | null;
  setUser: (u: User | null) => void;
  mode: 'login' | 'register' | 'profile';
  back: string;
};

const PASSWORD_RULES = [
  { id: 'len', label: '8–128 characters', test: (p: string) => p.length >= 8 && p.length <= 128 },
  { id: 'upper', label: '1 uppercase letter (A–Z)', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', label: '1 lowercase letter (a–z)', test: (p: string) => /[a-z]/.test(p) },
  { id: 'num', label: '1 number (0–9)', test: (p: string) => /\d/.test(p) },
  { id: 'sym', label: '1 special symbol (!@#$…)', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export default function Account({ user, setUser, mode, back }: Props) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pwd, setPwd] = useState('');
  const [ledger, setLedger] = useState<CashbackEntry[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const profile = mode === 'profile';
  const register = mode === 'register';
  const title = profile ? 'Profile' : register ? 'Create account' : 'Sign in';

  const checkPassword = register || (profile && pwd.length > 0);
  const allRulesPass = PASSWORD_RULES.every((r) => r.test(pwd));

  // Always refresh profile + cashback balance & ledger when opening Profile
  useEffect(() => {
    if (!profile || !user) return;
    let active = true;
    setLedgerLoading(true);
    Promise.all([api<User | null>('me'), api<CashbackEntry[]>('cashback')])
      .then(([freshUser, rows]) => {
        if (!active) return;
        if (freshUser) setUser(freshUser);
        setLedger(rows);
      })
      .catch(() => {
        if (active) setLedger([]);
      })
      .finally(() => {
        if (active) setLedgerLoading(false);
      });
    return () => { active = false; };
  }, [profile]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (checkPassword && !allRulesPass) {
      setError('Use 8 to 128 characters with uppercase, lowercase, number, and symbol');
      return;
    }
    const form = e.currentTarget;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const data = Object.fromEntries(new FormData(form));
      const result = await api<User>(profile ? 'me' : mode, profile ? 'PUT' : 'POST', data);
      setUser(result);
      if (profile) {
        form.reset();
        setPwd('');
        setSaved(true);
      } else {
        location.hash = back;
      }
    } catch (ex) {
      setError(message(ex));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await api('logout', 'POST');
      setUser(null);
      location.hash = '#/';
    } catch (ex) {
      setError(message(ex));
    }
  }

  const cashbackBalance = user?.cashback ?? 0;

  return (
    <section className="account panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <style>{`
        @keyframes keshGradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes keshFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes keshGlowPulse {
          0%, 100% { opacity: 0.45; transform: scale(1); }
          50% { opacity: 0.85; transform: scale(1.12); }
        }
        @keyframes keshDotPulse {
          0%, 100% { opacity: 0.85; r: 2.1; }
          50% { opacity: 1; r: 2.8; }
        }
        .kesh-profile-hero {
          background: linear-gradient(120deg, #0A192F, #112240, #0d3b66, #0A192F);
          background-size: 300% 300%;
          animation: keshGradientShift 10s ease infinite;
          color: #f8fafc;
          border-radius: 14px;
          padding: 1.5rem;
          border: 1px solid rgba(0, 229, 255, 0.25);
        }
        .kesh-auth-brand {
          position: relative;
          overflow: hidden;
          background: linear-gradient(145deg, #0A192F 0%, #112240 60%, #0d3b66 100%);
          border: 1px solid rgba(0, 229, 255, 0.25);
          border-radius: 14px;
          padding: 3rem 1.75rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1.25rem;
          color: #f8fafc;
          min-height: 360px;
        }
        .kesh-auth-glow {
          position: absolute;
          width: 220px;
          height: 220px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(0, 229, 255, 0.28) 0%, rgba(10, 25, 47, 0) 70%);
          animation: keshGlowPulse 4s ease-in-out infinite;
          pointer-events: none;
        }
        .kesh-auth-logo-wrap {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1.1rem;
          animation: keshFloat 4.5s ease-in-out infinite;
        }
        .kesh-auth-logo-svg {
          filter: drop-shadow(0 0 22px rgba(0, 229, 255, 0.45));
        }
        .kesh-auth-dot {
          animation: keshDotPulse 2.4s ease-in-out infinite;
        }
        .kesh-auth-wordmark {
          font-size: 2.8rem;
          font-weight: 800;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          background: linear-gradient(90deg, #ffffff 0%, #00E5FF 55%, #D4AF37 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin: 0;
        }
      `}</style>

      {profile && user && (
        <div className="kesh-profile-hero">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#00E5FF', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                <Sparkles size={16} />
                <span>{t('Kesh Member')}</span>
              </div>
              <h1 style={{ margin: 0, fontSize: '1.6rem', color: '#fff' }}>{user.name}</h1>
              <p style={{ margin: '0.25rem 0 0', opacity: 0.8, fontSize: '0.95rem' }}>
                {user.email}
              </p>
            </div>

            <div
              style={{
                background: 'rgba(10, 25, 47, 0.75)',
                border: '1px solid rgba(212, 175, 55, 0.5)',
                borderRadius: '12px',
                padding: '0.9rem 1.25rem',
                minWidth: '185px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#D4AF37', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <Wallet size={15} />
                <span>Kesh Bonus (10%)</span>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#fff', marginTop: '0.2rem' }}>
                {cashbackBalance.toLocaleString()} ₸
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', alignItems: 'stretch' }}>
        {!profile && (
          <div className="kesh-auth-brand" aria-hidden="true">
            <div className="kesh-auth-glow" />
            <div className="kesh-auth-logo-wrap">
              <svg
                className="kesh-auth-logo-svg"
                width="108"
                height="108"
                viewBox="0 0 32 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="32" height="32" rx="8" fill="#071224" stroke="#00E5FF" strokeWidth="1.2" />
                <path
                  d="M10 8V24M10 16L21 8M14 13L22 24"
                  stroke="#00E5FF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle className="kesh-auth-dot" cx="22" cy="8" r="2.2" fill="#D4AF37" />
              </svg>
              <span className="kesh-auth-wordmark">Kesh</span>
            </div>
          </div>
        )}

        <form onSubmit={submit} onChange={() => setSaved(false)} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {!profile && (
            <>
              <UserRound className="accent" size={34} />
              <h1>{t(title)}</h1>
            </>
          )}
          {profile && <h2 style={{ marginTop: 0 }}>{t('Account settings')}</h2>}

          {mode !== 'login' && (
            <label>
              {t('Name')}
              <input required name="name" defaultValue={user?.name} maxLength={50} autoComplete="name" />
            </label>
          )}
          {!profile && (
            <label>
              {t('Email')}
              <input required name="email" type="email" maxLength={160} autoComplete="email" />
            </label>
          )}
          {profile && (
            <label>
              {t('Current password')}
              <input
                name="old"
                type="password"
                autoComplete="current-password"
                placeholder={t('Only to change password')}
              />
            </label>
          )}
          <label>
            {t(profile ? 'New password' : 'Password')}
            <input
              name="password"
              minLength={8}
              maxLength={128}
              type="password"
              required={!profile}
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>

          {checkPassword && (
            <ul style={{ listStyle: 'none', padding: 0, margin: '0.5rem 0 1rem', display: 'grid', gap: '0.3rem', fontSize: '0.85rem' }}>
              {PASSWORD_RULES.map((rule) => {
                const ok = rule.test(pwd);
                return (
                  <li
                    key={rule.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      color: ok ? '#10b981' : '#94a3b8',
                    }}
                  >
                    {ok ? <Check size={14} /> : <X size={14} />}
                    <span>{t(rule.label)}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {error && <p role="alert">{t(error)}</p>}
          {saved && <p role="status">{t('Saved')}</p>}

          <button className="cta full" disabled={busy || (checkPassword && !allRulesPass)}>
            {t(profile ? 'Save' : title)}
            <ArrowRight size={17} />
          </button>

          {profile ? (
            <button type="button" className="sub full" onClick={logout}>
              {t('Sign out')}
            </button>
          ) : (
            <a className="accent" href={register ? '#/login' : '#/register'} style={{ marginTop: '0.5rem' }}>
              {t(register ? 'Sign in' : 'Create account')}
            </a>
          )}
        </form>

        {profile && (
          <div style={{ background: 'rgba(10, 25, 47, 0.04)', border: '1px solid rgba(148, 163, 184, 0.25)', borderRadius: '12px', padding: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <History size={18} className="accent" />
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{t('Cashback history')}</h2>
            </div>

            {ledgerLoading ? (
              <p>{t('Loading…')}</p>
            ) : ledger.length === 0 ? (
              <p style={{ opacity: 0.75, fontSize: '0.9rem' }}>{t('No cashback transactions yet. Earn 10% on every paid booking.')}</p>
            ) : (
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {ledger.map((item) => {
                  const positive = item.amount >= 0;
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.6rem 0.75rem',
                        borderRadius: '8px',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{t(({earn: 'Bonus earned', spend: 'Bonus used', reverse: 'Reward reversed', refund: 'Bonus refunded'})[item.kind])} · {item.note.split(' ').pop()}</div>
                        <div style={{ fontSize: '0.78rem', opacity: 0.7 }}>
                          {item.created}
                        </div>
                      </div>
                      <div
                        style={{
                          fontWeight: 700,
                          color: positive ? '#10b981' : '#ef4444',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {positive ? '+' : ''}
                        {item.amount.toLocaleString()} ₸
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}