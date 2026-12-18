import {useState, useEffect, useRef} from 'react';
import {
  CreditCard,
  Smartphone,
  QrCode,
  ChevronDown,
  ArrowLeft,
  LockKeyhole,
  Mail,
  Ticket,
  CheckCircle2
} from 'lucide-react';

import {useI18n} from '@/i18n';
import {price, day, time} from '@/lib/bookingApi';
import type {Movie, Screening} from '@/types/ticketing';
import Art from './Art';

export type PaymentMethod = 'card' | 'apple' | 'kaspi';

type TicketItem = {
  seat: string;
  label: string;
  amount: number;
};

type Props = {
  movie: Movie;
  show: Screening;
  cinemaName: string;

  items: TicketItem[];
  total: number;
  userEmail: string;
  busy: boolean;
  onCancel: () => void;

  onPay: (
    method: PaymentMethod,
    email: string | null
  ) => Promise<{emailSent: boolean | null} | null>;
};

export default function Payment({
  movie,
  show,
  cinemaName,
  items,
  total,
  userEmail,
  busy,
  onCancel,
  onPay
}: Props) {

  const {t, lang} = useI18n();

  // Payment method
  const [method, setMethod] =
    useState<PaymentMethod | ''>('');

  // Demo bank card
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

  // Email
  const [showQr, setShowQr] = useState(false);
  const [paymentStage, setPaymentStage] =
  useState<'idle' | 'loading' | 'success'>('idle');

  const [emailSent, setEmailSent] =
  useState<boolean | null>(null);

  const qrTimer = useRef<number | null>(null);

  const inProgress = useRef(false);

  const active = useRef(true);
  useEffect(() => {
  active.current = true;

  return () => {
    active.current = false;

    if (qrTimer.current !== null) {
      window.clearTimeout(qrTimer.current);
    }
  };
}, []);

useEffect(() => {

  if (paymentStage !== 'success') return;

  const timer = window.setTimeout(() => {

    location.hash = '#/';

    window.scrollTo({
      top: 0,
      behavior: 'instant'
    });

  }, 2000);

  return () => window.clearTimeout(timer);

}, [paymentStage]);
  const [sendEmail, setSendEmail] = useState(false);
  const [email, setEmail] = useState(userEmail);

  // Demo card validation
  const cardValid =
    /^\d{16}$/.test(cardNumber.replace(/\s/g, '')) &&
    /^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry) &&
    /^\d{3}$/.test(cvv);

  const emailValid =
    !sendEmail ||
    (
      email.length <= 160 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    );

  // Payment button validation
  const canPay =
  items.length > 0 &&
  method !== '' &&
  (method !== 'card' || cardValid) &&
  emailValid &&
  !busy &&
  !showQr &&
  paymentStage === 'idle';

  function formatCard(value: string) {
    return value
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(.{4})/g, '$1 ')
      .trim();
  }

  function formatExpiry(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 4);

    return digits.length > 2
      ? digits.slice(0, 2) + '/' + digits.slice(2)
      : digits;
  }

  async function startPayment(
  selectedMethod: PaymentMethod
) {

  if (
    inProgress.current ||
    busy ||
    !items.length ||
    !emailValid ||
    (selectedMethod === 'card' && !cardValid)
  ) return;

  inProgress.current = true;

  setShowQr(false);
  setPaymentStage('loading');

  // 3 секунд жүктелу анимациясы

  await new Promise<void>(resolve => {
    window.setTimeout(resolve, 3000);
  });

  if (!active.current) return;

  try {

    // Backend арқылы бронь жасау

    const result = await onPay(
      selectedMethod,
      sendEmail ? email.trim() : null
    );

    if (!active.current) return;

    if (result !== null) {

      setEmailSent(result.emailSent);
      setPaymentStage('success');

    } else {

      setPaymentStage('idle');
      inProgress.current = false;

    }

  } catch {

    if (active.current) {
      setPaymentStage('idle');
      inProgress.current = false;
    }

  }

}


async function pay() {

  if (!canPay || !method) return;

  await startPayment(method);

}


function openKaspi() {

  if (busy || inProgress.current || showQr) return;

  if (!emailValid) {
    window.alert(t('Invalid email'));
    return;
  }

  setMethod('kaspi');
  setShowQr(true);

  if (qrTimer.current !== null) {
    window.clearTimeout(qrTimer.current);
  }

  // QR суретін 5 секунд көрсету

  qrTimer.current = window.setTimeout(() => {

    qrTimer.current = null;

    void startPayment('kaspi');

  }, 4000);

}


function closeKaspi() {

  if (qrTimer.current !== null) {

    window.clearTimeout(qrTimer.current);

    qrTimer.current = null;

  }

  setShowQr(false);
  setMethod('');

}

  return (
    <section className="checkout-page">

      <button
        className="checkout-back"
        onClick={onCancel}
        disabled={busy}
      >
        <ArrowLeft size={19}/>
        {t('Previous')}
      </button>

      <h1>{t('Payment')}</h1>

      <p className="checkout-security">
        <LockKeyhole size={17}/>
        {t('Demo payment. No real money is charged')}
      </p>

      <div className="checkout-grid">

        {/* LEFT SIDE */}

        <div className="checkout-left">

          {/* PAYMENT METHODS */}

          <section className="checkout-panel panel">

            <h2>{t('Payment method')}</h2>

            {/* BANK CARD */}

            <label className={
              'payment-method ' +
              (method === 'card' ? 'method-active' : '')
            }>

              <CreditCard size={25}/>

              <strong>{t('Card payment')}</strong>

              <input
                type="radio"
                name="payment"
                checked={method === 'card'}
                onChange={() => setMethod('card')}
                disabled={busy}
              />

            </label>

            {method === 'card' && (

              <div className="bank-card">

                <div className="card-brands">

                  <CreditCard size={25}/>

                  <div>
                    <b className="visa-logo">VISA</b>
                    <span className="mastercard-logo">
                      <i/>
                      <i/>
                    </span>
                  </div>

                </div>

                <input
                  type="text"
                  inputMode="numeric"
                  placeholder={t('Card number')}
                  aria-label={t('Card number')}
                  value={cardNumber}
                  autoComplete="off"
                  onChange={e =>
                    setCardNumber(formatCard(e.target.value))
                  }
                />

                <div className="card-bottom">

                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="MM/YY"
                    aria-label={t('Expiry date')}
                    value={expiry}
                    autoComplete="off"
                    onChange={e =>
                      setExpiry(formatExpiry(e.target.value))
                    }
                  />

                  <input
                    type="password"
                    inputMode="numeric"
                    placeholder="CVV"
                    aria-label="CVV"
                    autoComplete="off"
                    value={cvv}
                    maxLength={3}
                    onChange={e =>
                      setCvv(e.target.value.replace(/\D/g, ''))
                    }
                  />

                </div>

                <small>
                  {t('Use test card only')}
                </small>

                <small>
                  4242 4242 4242 4242 · 12/30 · 123
                </small>

              </div>
            )}

            {/* APPLE PAY */}

            <label className={
              'payment-method ' +
              (method === 'apple' ? 'method-active' : '')
            }>

              <Smartphone size={25}/>

              <strong>Apple Pay</strong>

              <input
                type="radio"
                name="payment"
                checked={method === 'apple'}
                onChange={() => setMethod('apple')}
                disabled={busy}
              />

            </label>

            {/* KASPI QR */}

            <button
              className={
                'kaspi-button ' +
                (method === 'kaspi' ? 'method-active' : '')
              }
              onClick={openKaspi}
              aria-pressed={method === 'kaspi'}
              disabled={busy}
            >

              <QrCode size={25}/>

              <strong>Kaspi QR</strong>

              <ChevronDown size={20}/>

            </button>

            {showQr && (
  <div
    className="qr-overlay"
    onClick={closeKaspi}
  >
    <div
      className="qr-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Kaspi QR"
      onClick={e => e.stopPropagation()}
    >

      <button
        className="qr-close"
        onClick={() => setShowQr(false)}
        aria-label={t('Close')}
      >
        ×
      </button>

      <h2>Kaspi QR</h2>

      <img
        src="/kaspi-qr.png"
        alt="Kaspi QR demo"
      />

      <small>
        {t('Demo QR. Do not transfer money')}
      </small>

      <strong className="qr-price">
        {price(total)}
      </strong>

      <button
        className="cta full"
        onClick={() => setShowQr(false)}
      >
        {t('Close')}
      </button>

    </div>
  </div>
)}

          </section>

          {/* EMAIL */}

          <section className="checkout-panel panel">

            <h2>
              <Mail size={23}/> Email
            </h2>

            <div className="email-option">

              <label className="email-switch-row">

                <span>{t('Send ticket by email')}</span>

                <input
                  className="email-switch"
                  type="checkbox"
                  checked={sendEmail}
                  onChange={e =>
                    setSendEmail(e.target.checked)
                  }
                  disabled={busy}
                />

              </label>

              {sendEmail && (

                <div className="email-input">

                  <label>{t('Email')}</label>

                  <input
                    type="email"
                    placeholder="example@gmail.com"
                    value={email}
                    maxLength={160}
                    onChange={e => setEmail(e.target.value)}
                  />

                  {!emailValid && (
                    <small>
                      {t('Invalid email')}
                    </small>
                  )}

                </div>

              )}

            </div>

          </section>

        </div>

        {/* RIGHT SIDE */}

        <aside className="checkout-panel panel checkout-order">

          <div className="checkout-movie">

  <div className="cover checkout-movie-poster">
    <Art id={movie.art}/>
  </div>

  <div className="checkout-movie-info">

    <h2>{movie[lang]}</h2>

    <div className="checkout-movie-date">

      <span>
        {day(show.starts)} · {time(show.starts)}
      </span>

      <span className="checkout-language">
        {show.audio.toUpperCase()}
      </span>

      <span className="checkout-age">
        {movie.age}+
      </span>

    </div>

    <p>
      {cinemaName} · {t('Hall')} {show.hall}
    </p>

  </div>

</div>

          {/* TICKET LIST */}

          <details className="checkout-tickets">

            <summary>

              <Ticket size={20}/>

              <span>
                {t('Tickets: {n}', {n: items.length})}
              </span>

              <ChevronDown size={20}/>

            </summary>

            <div className="checkout-ticket-list">

              {items.map(item => (

                <div
                  className="checkout-ticket-row"
                  key={item.seat}
                >

                  <div>

                    <strong className="checkout-ticket-description">

  {item.seat.charCodeAt(0) - 64} {t('Row').toLowerCase()},
  {' '}
  {item.seat.slice(1)} {t('Seat').toLowerCase()}

  {' · '}

  {t(item.label)}

</strong>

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

          <hr/>

          <div className="checkout-total">

            <span>{t('Total')}</span>

            <strong>{price(total)}</strong>

          </div>

          {/* PAY BUTTON */}

                  </aside>

        <div className="checkout-actions">

          {method === '' && (
            <small>
              {t('Choose a payment method')}
            </small>
          )}

          <button
            className="cta checkout-pay"
            disabled={!canPay}
            onClick={pay}
          >
            <LockKeyhole size={19}/>

            {busy
              ? t('Loading…')
              : `${t('Pay')} ${price(total)}`
            }

          </button>

          <button
            className="sub checkout-cancel"
            onClick={onCancel}
            disabled={busy}
          >
            {t('Cancel booking')}
          </button>

        </div>

      </div>
    {/* PAYMENT LOADING */}

{paymentStage === 'loading' && (

  <div
    className="payment-status-overlay loading-overlay"
    role="status"
  >

    <div className="payment-loading-content">

      <div className="payment-spinner"/>

      <h2>
        {t('Processing payment')}
      </h2>

      <p>
        {t('Demo payment')}
      </p>

    </div>

  </div>

)}


{/* PAYMENT SUCCESS */}

{paymentStage === 'success' && (

  <div
    className="payment-status-overlay success-overlay"
    role="status"
  >

    <div className="payment-success-box">

      <div className="payment-success-icon">

        <CheckCircle2
          size={80}
          strokeWidth={1.8}
        />

      </div>

      <h2>
        {t('Payment successful')}
      </h2>

      <p className="payment-success-price">

        {price(total)}

      </p>

      <p>
        {t('Your tickets have been booked')}
      </p>

      <small>
        {t('Demo payment. No real money is charged')}
      </small>

      {emailSent !== null && (
        <small>
          {t(emailSent ? 'Email sent' : 'Email not sent')}
        </small>
      )}

      <small>
        {t('Returning to home page')}
      </small>

      <div className="success-progress">

        <div/>

      </div>

    </div>

  </div>

)}
    </section>
  );
}