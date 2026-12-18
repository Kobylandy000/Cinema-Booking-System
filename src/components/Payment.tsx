import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, Mail, QrCode, Smartphone, Wallet } from 'lucide-react';
import { useI18n } from '@/i18n';
import { day, price, time } from '@/lib/bookingApi';
import type { Movie, Screening } from '@/types/ticketing';
import Art from './Art';

export type PaymentMethod = 'card' | 'apple' | 'kaspi';

type LineItem = {
  seat: string;
  label: string;
  amount: number;
};

type Props = {
  movie: Movie;
  show: Screening;
  cinemaName: string;
  items: LineItem[];
  total: number;
  userEmail: string;
  cashbackBalance?: number;
  isGuest: boolean;
  busy: boolean;
  onPay: (
    method: PaymentMethod,
    email: string | null,
    useCashback?: boolean
  ) => Promise<{ emailSent: boolean | null; code?: string } | null>;
  onCancel: () => void;
};

export default function Payment({
  movie,
  show,
  cinemaName,
  items,
  total,
  userEmail,
  cashbackBalance = 0,
  isGuest,
  busy,
  onPay,
  onCancel,
}: Props) {
  const { t, lang } = useI18n();
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [useCashback, setUseCashback] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [email, setEmail] = useState(userEmail);
  const [sendEmail, setSendEmail] = useState(!isGuest);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ code: string; emailSent: boolean | null; paid: number; used: number } | null>(null);

  const availableBonus = !isGuest ? Math.max(0, cashbackBalance) : 0;
  const cashbackDiscount = useCashback ? Math.min(availableBonus, total) : 0;
  const finalTotal = Math.max(0, total - cashbackDiscount);

  function formatCard(value: string) {
    return value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  }

  function formatExpiry(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || done) return;
    setError('');

    const targetEmail = isGuest ? email.trim() : sendEmail ? email.trim() : null;
    if (isGuest && !targetEmail) {
      setError('Invalid email');
      return;
    }

    if (method === 'card' && finalTotal > 0) {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12 || !/^\d{2}\/\d{2}$/.test(expiry) || cvc.replace(/\D/g, '').length < 3) {
        setError('Invalid input');
        return;
      }
    }

    const result = await onPay(method, targetEmail, useCashback);
    if (!result) return;

    setDone({
      code: result.code || 'KESH-CONFIRMED',
      emailSent: result.emailSent,
      paid: finalTotal,
      used: cashbackDiscount,
    });
  }

  if (done) {
    return (
      <section className="panel" style={{ padding: '2rem', display: 'grid', gap: '1rem', maxWidth: '640px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#10b981' }}>
          <CheckCircle2 size={28} />
          <h2 style={{ margin: 0 }}>{t('Payment successful')}</h2>
        </div>
        <p style={{ margin: 0 }}>{t('Your tickets have been booked')}</p>
        <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.95rem' }}>
          <div><strong>{t('Booking code')}:</strong> {done.code}</div>
          <div><strong>{t('Total')}:</strong> {price(done.paid)}</div>
          {done.used > 0 && (
            <div style={{ color: '#D4AF37' }}>
              <strong>{t('Kesh Bonus discount')}:</strong> -{price(done.used)}
            </div>
          )}
          {done.emailSent === true && <div style={{ color: '#10b981' }}>{t('Email sent')}</div>}
          {done.emailSent === false && <div style={{ opacity: 0.78 }}>{t('Email not sent')}</div>}
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
          <a className="cta" href={`#/bookings/${encodeURIComponent(done.code)}`}>{t('My tickets')}</a>
          <a className="sub" href="#/">{t('Movies')}</a>
        </div>
      </section>
    );
  }

  return (
    <section className="checkout" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
      <form className="panel" onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'grid', gap: '1.1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <h2 style={{ margin: 0 }}>{t('Payment')}</h2>
          <button type="button" className="sub" onClick={onCancel} disabled={busy}>
            <ArrowLeft size={16} />{t('Previous')}
          </button>
        </div>

        {availableBonus > 0 && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.9rem 1rem',
              borderRadius: '12px',
              border: useCashback ? '1px solid #D4AF37' : '1px solid rgba(148, 163, 184, 0.28)',
              background: useCashback ? 'rgba(212, 175, 55, 0.12)' : 'transparent',
              cursor: 'pointer',
              margin: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Wallet size={19} style={{ color: '#D4AF37', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 600 }}>{t('Use Kesh Bonus')}</div>
                <small style={{ opacity: 0.8 }}>
                  {t('Available: {amount}').replace('{amount}', price(availableBonus))}
                </small>
              </div>
            </div>
            <input
              type="checkbox"
              checked={useCashback}
              onChange={(e) => setUseCashback(e.target.checked)}
              disabled={busy}
            />
          </label>
        )}

        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{t('Payment method')}</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
            <button
              type="button"
              className={method === 'card' ? 'cta' : 'sub'}
              onClick={() => setMethod('card')}
              style={{ justifyContent: 'center' }}
            >
              <CreditCard size={16} />{t('Card payment')}
            </button>
            <button
              type="button"
              className={method === 'apple' ? 'cta' : 'sub'}
              onClick={() => setMethod('apple')}
              style={{ justifyContent: 'center' }}
            >
              <Smartphone size={16} />Apple Pay
            </button>
            <button
              type="button"
              className={method === 'kaspi' ? 'cta' : 'sub'}
              onClick={() => setMethod('kaspi')}
              style={{ justifyContent: 'center' }}
            >
              <QrCode size={16} />Kaspi QR
            </button>
          </div>
        </div>

        {method === 'card' && finalTotal > 0 && (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            <label style={{ margin: 0 }}>
              {t('Card number')}
              <input
                required
                inputMode="numeric"
                placeholder="4242 •••• •••• 4242"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCard(e.target.value))}
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <label style={{ margin: 0 }}>
                {t('Expiry date')}
                <input
                  required
                  inputMode="numeric"
                  placeholder="MM/YY"
                  value={expiry}
                  onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                />
              </label>
              <label style={{ margin: 0 }}>
                CVC
                <input
                  required
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="123"
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </label>
            </div>
            <small style={{ opacity: 0.72 }}>{t('Use test card only')}</small>
          </div>
        )}

        {method === 'kaspi' && finalTotal > 0 && (
          <div className="panel" style={{ padding: '0.9rem', fontSize: '0.88rem', opacity: 0.85 }}>
            {t('Demo QR. Do not transfer money')}
          </div>
        )}

        {isGuest ? (
          <label style={{ margin: 0 }}>
            {t('Email')}
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
            />
          </label>
        ) : (
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
            />
            <Mail size={15} />
            <span>{t('Send ticket by email')}</span>
          </label>
        )}

        {error && <p role="alert" style={{ margin: 0 }}>{t(error)}</p>}

        <button className="cta full" disabled={busy}>
          <Lock size={16} />
          {busy ? t('Processing payment') : `${t('Pay')} · ${price(finalTotal)}`}
        </button>
        <small style={{ textAlign: 'center', opacity: 0.72 }}>{t('Demo payment. No real money is charged')}</small>
      </form>

      <aside className="panel" style={{ padding: '1.5rem', display: 'grid', gap: '0.85rem' }}>
        <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
          <div className="thumbnail" style={{ width: '64px', flexShrink: 0 }}><Art id={movie.art} /></div>
          <div>
            <h3 style={{ margin: 0 }}>{movie[lang]}</h3>
            <small style={{ opacity: 0.78 }}>{cinemaName} · {day(show.starts)} · {time(show.starts)}</small>
          </div>
        </div>

        <hr style={{ width: '100%', opacity: 0.2 }} />

        {items.map((item) => (
          <div key={item.seat} className="between" style={{ fontSize: '0.92rem' }}>
            <span>{t('Seat')} {item.seat} · {t(item.label)}</span>
            <strong>{price(item.amount)}</strong>
          </div>
        ))}

        <hr style={{ width: '100%', opacity: 0.2 }} />

        <div className="between">
          <span>{t('Order cost')}</span>
          <strong>{price(total)}</strong>
        </div>

        {cashbackDiscount > 0 && (
          <div className="between" style={{ color: '#D4AF37' }}>
            <span>{t('Kesh Bonus discount')}</span>
            <strong>-{price(cashbackDiscount)}</strong>
          </div>
        )}

        <div className="between" style={{ fontSize: '1.1rem' }}>
          <strong>{t('Total')}</strong>
          <strong>{price(finalTotal)}</strong>
        </div>
      </aside>
    </section>
  );
}