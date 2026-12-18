import { api } from '@/lib/bookingApi';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Smartphone,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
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

function makeDemoQrSvg(text: string): string {
  const payload = encodeURIComponent(text);
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="210" height="210" viewBox="0 0 21 21"><rect width="21" height="21" fill="white"/><rect x="1" y="1" width="7" height="7" fill="black"/><rect x="2" y="2" width="5" height="5" fill="white"/><rect x="3" y="3" width="3" height="3" fill="black"/><rect x="13" y="1" width="7" height="7" fill="black"/><rect x="14" y="2" width="5" height="5" fill="white"/><rect x="15" y="3" width="3" height="3" fill="black"/><rect x="1" y="13" width="7" height="7" fill="black"/><rect x="2" y="14" width="5" height="5" fill="white"/><rect x="3" y="15" width="3" height="3" fill="black"/><rect x="10" y="3" width="2" height="2" fill="black"/><rect x="10" y="7" width="4" height="2" fill="black"/><rect x="3" y="10" width="3" height="2" fill="black"/><rect x="9" y="10" width="3" height="3" fill="black"/><rect x="14" y="10" width="5" height="2" fill="black"/><rect x="10" y="15" width="2" height="5" fill="black"/><rect x="14" y="14" width="3" height="3" fill="black"/><rect x="18" y="16" width="2" height="4" fill="black"/><text x="10.5" y="20.5" font-size="1.2" text-anchor="middle" fill="black">${payload.slice(0, 12)}</text></svg>`;
}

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
  const [sendEmail, setSendEmail] = useState(false);
  const [mailAvailable, setMailAvailable] = useState(false);
  useEffect(() => {
    if (isGuest) return;
    let active = true;
    api<{available: boolean}>('email-status')
      .then(r => { if (active) setMailAvailable(r.available); })
      .catch(() => { if (active) setMailAvailable(false); });
    return () => { active = false; };
  }, [isGuest]);
  const [qrOpen, setQrOpen] = useState(false);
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

  async function submitPayment() {
    if (busy || done) return;
    setError('');

    const targetEmail = isGuest || sendEmail ? email.trim() : null;
    if ((isGuest || sendEmail) && !targetEmail) {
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

    setQrOpen(false);
    setDone({
      code: result.code || 'KESH-CONFIRMED',
      emailSent: result.emailSent,
      paid: finalTotal,
      used: cashbackDiscount,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (method === 'kaspi' && finalTotal > 0 && !qrOpen) {
      setQrOpen(true);
      return;
    }
    await submitPayment();
  }

  if (done) {
    return (
      <section className="payment-status-overlay" style={{ position: 'static', background: 'transparent', padding: '1rem 0' }}>
        <div className="payment-success-box">
          <div className="payment-success-icon">
            <CheckCircle2 size={56} />
          </div>
          <h2>{t('Payment successful')}</h2>
          <p>{t('Your tickets have been booked')}</p>
          <div className="payment-success-price">{price(done.paid)}</div>
          <small>
            {t('Booking code')}: <strong>{done.code}</strong>
          </small>
          {done.used > 0 && (
            <small style={{ color: '#facc15' }}>
              {t('Kesh Bonus discount')}: -{price(done.used)}
            </small>
          )}
          {done.emailSent === true && <small className="success">{t('Email sent')}</small>}
          {done.emailSent === false && <small>{t('Email not sent')}</small>}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.5rem' }}>
            <a className="cta" href={`#/bookings/${encodeURIComponent(done.code)}`}>{t('My tickets')}</a>
            <a className="sub" href="#/">{t('Movies')}</a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="checkout-page">
      <button type="button" className="checkout-back" onClick={onCancel} disabled={busy}>
        <ArrowLeft size={16} />{t('Previous')}
      </button>
      <h1>{t('Payment')}</h1>
      <div className="checkout-security">
        <ShieldCheck size={16} />
        <span>{t('Demo payment. No real money is charged')}</span>
      </div>

      <form className="checkout-grid" onSubmit={handleSubmit}>
        <aside className="checkout-order checkout-panel">
          <div className="checkout-movie">
            <div className="thumbnail checkout-movie-poster">
              <Art id={movie.art} />
            </div>
            <div className="checkout-movie-info">
              <h2>{movie[lang]}</h2>
              <div className="checkout-movie-date">
                <span>{cinemaName}</span>
                <span>·</span>
                <span>{day(show.starts)}</span>
                <span>·</span>
                <span>{time(show.starts)}</span>
                <span className="checkout-language">{show.audio.toUpperCase()}</span>
                <span className="checkout-age">{movie.age}+</span>
              </div>
              <p>{t('Hall')} {show.hall}</p>
            </div>
          </div>

          <details className="checkout-tickets" open>
            <summary>
              <Ticket size={18} />
              <span>{t('Tickets')} ({items.length})</span>
              <ChevronDown size={18} />
            </summary>
            <div className="checkout-ticket-list">
              {items.map((item) => (
                <div key={item.seat} className="checkout-ticket-row">
                  <div>
                    <div className="checkout-ticket-description">
                      {t('Seat')} {item.seat}
                    </div>
                    <small>{t(item.label)}</small>
                  </div>
                  <b>{price(item.amount)}</b>
                </div>
              ))}
            </div>
          </details>

          <div className="checkout-cost">
            <span>{t('Order cost')}</span>
            <strong>{price(total)}</strong>
          </div>

          {cashbackDiscount > 0 && (
            <div className="checkout-cost" style={{ color: '#facc15' }}>
              <span>{t('Kesh Bonus discount')}</span>
              <strong>-{price(cashbackDiscount)}</strong>
            </div>
          )}

          <hr />

          <div className="checkout-total">
            <span>{t('Total')}</span>
            <strong>{price(finalTotal)}</strong>
          </div>
        </aside>

        <div className="checkout-left">
          {availableBonus > 0 && (
            <div className="checkout-panel" style={{ padding: '18px 22px' }}>
              <div className="email-switch-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <Wallet size={20} style={{ color: '#facc15', flexShrink: 0 }} />
                  <div>
                    <strong style={{ display: 'block' }}>{t('Use Kesh Bonus')}</strong>
                    <small>{t('Available: {amount}').replace('{amount}', price(availableBonus))}</small>
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="email-switch"
                  checked={useCashback}
                  onChange={(e) => setUseCashback(e.target.checked)}
                  disabled={busy}
                  aria-label={t('Use Kesh Bonus')}
                />
              </div>
            </div>
          )}

          <div className="checkout-panel">
            <h2><CreditCard size={20} />{t('Payment method')}</h2>

            <label className={`payment-method ${method === 'card' ? 'method-active' : ''}`}>
              <input
                type="radio"
                name="payMethod"
                checked={method === 'card'}
                onChange={() => { setMethod('card'); setQrOpen(false); }}
              />
              <CreditCard size={20} />
              <strong>{t('Card payment')}</strong>
            </label>

            {method === 'card' && finalTotal > 0 && (
              <div className="bank-card">
                <div className="card-brands">
                  <small>{t('Use test card only')}</small>
                  <div>
                    <span className="visa-logo">VISA</span>
                    <span className="mastercard-logo" aria-hidden="true">
                      <i /><i />
                    </span>
                  </div>
                </div>
                <input
                  required
                  inputMode="numeric"
                  placeholder="4242 •••• •••• 4242"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCard(e.target.value))}
                />
                <div className="card-bottom">
                  <input
                    required
                    inputMode="numeric"
                    placeholder="MM/YY"
                    value={expiry}
                    onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                  />
                  <input
                    required
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="CVC"
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
              </div>
            )}

            <label className={`payment-method ${method === 'apple' ? 'method-active' : ''}`}>
              <input
                type="radio"
                name="payMethod"
                checked={method === 'apple'}
                onChange={() => { setMethod('apple'); setQrOpen(false); }}
              />
              <Smartphone size={20} />
              <strong>Apple Pay</strong>
            </label>

            <button
              type="button"
              className={`kaspi-button ${method === 'kaspi' ? 'method-active' : ''}`}
              onClick={() => { setMethod('kaspi'); setQrOpen(true); }}
            >
              <QrCode size={20} />
              <strong>Kaspi QR</strong>
              <small>{t('Demo QR. Do not transfer money')}</small>
            </button>
          </div>

          <div className="checkout-panel email-option">
            <div className="email-switch-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Mail size={18} style={{ color: '#c084fc' }} />
                <span>{t(isGuest ? 'Booking email' : mailAvailable ? 'Send ticket by email' : 'Email is offline. Save your ticket as PDF.')}</span>
              </div>
              <input
                type="checkbox"
                className="email-switch"
                checked={isGuest ? true : sendEmail}
                disabled={isGuest || busy || !mailAvailable}
                onChange={(e) => setSendEmail(e.target.checked)}
                aria-label={t(isGuest ? 'Booking email' : mailAvailable ? 'Send ticket by email' : 'Email is offline. Save your ticket as PDF.')}
              />
            </div>

            {(isGuest || sendEmail) && (
              <div className="email-input">
                <label htmlFor="ticket-email">{t('Email')}</label>
                <input
                  id="ticket-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@gmail.com"
                />
              </div>
            )}
          </div>

          {error && <p role="alert">{t(error)}</p>}
        </div>

        <div className="checkout-actions">
          <small>{t('Demo payment. No real money is charged')}</small>
          <button type="button" className="sub checkout-cancel" onClick={onCancel} disabled={busy}>
            {t('Previous')}
          </button>
          <button className="cta checkout-pay" disabled={busy}>
            <Lock size={16} />
            {busy ? t('Processing payment') : `${t('Pay')} · ${price(finalTotal)}`}
          </button>
        </div>
      </form>

      {qrOpen && method === 'kaspi' && (
        <div className="qr-overlay" role="dialog" aria-modal="true" aria-label="Kaspi QR">
          <div className="qr-modal">
            <button type="button" className="qr-close" aria-label={t('Close')} onClick={() => setQrOpen(false)}>
              <X size={18} />
            </button>
            <h2>Kaspi QR</h2>
            <img
              src="/kaspi-qr.png"
              alt="Demo Kaspi QR"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = '1';
                  img.src = makeDemoQrSvg(`KESH-${show.id}-${finalTotal}`);
                }
              }}
            />
            <div className="qr-price">{price(finalTotal)}</div>
            <div className="qr-waiting">
              <span className="waiting-dot" />
              <span>{t('Demo QR. Do not transfer money')}</span>
            </div>
            <button type="button" className="cta full" disabled={busy} onClick={submitPayment}>
              {busy ? t('Processing payment') : t('Confirm demo payment')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}