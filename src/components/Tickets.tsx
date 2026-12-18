import { useState, useEffect, type FormEvent } from 'react';
import type { Ticket, User } from '@/types/ticketing';
import { api, day, time, price, message } from '@/lib/bookingApi';
import { useI18n, t as translate } from '@/i18n';
import Art from './Art';
import { Printer, Download, CheckCircle2, Search, Wallet, CreditCard, TicketCheck } from 'lucide-react';

type ExtendedTicket = Ticket & {
  payment_method?: string;
  cashback_used?: number;
  cashback_earned?: number;
  guest_email?: string | null;
};

type Props = {
  admin?: boolean;
  code?: string;
  user?: User | null;
};

function printTicketPdf(
  b: ExtendedTicket,
  movieTitle: string,
  formattedDate: string,
  formattedTime: string,
  formattedPrice: string,
  saveAsPdf = false
) {
  const popup = window.open('', '_blank', 'width=680,height=780');
  if (!popup) {
    window.print();
    return;
  }

  const esc = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const paymentLabel = b.payment_method ? b.payment_method.toUpperCase() : 'CARD';
  const cashbackHtml =
    (b.cashback_used ?? 0) > 0 || (b.cashback_earned ?? 0) > 0
      ? `<div class="row"><span>Kesh Bonus</span><strong>${
          (b.cashback_used ?? 0) > 0 ? `-${b.cashback_used} ₸ ${translate('used')}` : ''
        }${(b.cashback_used ?? 0) > 0 && (b.cashback_earned ?? 0) > 0 ? ' · ' : ''}${
          (b.cashback_earned ?? 0) > 0 ? `+${b.cashback_earned} ₸ ${translate('earned')}` : ''
        }</strong></div>`
      : '';

  popup.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Kesh-Ticket-${esc(b.code)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
    }
    .toolbar {
      max-width: 520px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 12px 16px;
      font-size: 13px;
      color: #334155;
    }
    .btn {
      background: #0A192F;
      color: #00E5FF;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .ticket-card {
      max-width: 520px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #0A192F;
      border-radius: 16px;
      overflow: hidden;
    }
    .ticket-header {
      background: #0A192F;
      color: #ffffff;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: 0.04em; color: #00E5FF; }
    .code { font-family: monospace; font-size: 15px; font-weight: 700; color: #D4AF37; }
    .ticket-body { padding: 24px; }
    h1 { margin: 0 0 16px; font-size: 24px; line-height: 1.25; color: #0A192F; }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 10px 0;
      border-bottom: 1px dashed #cbd5e1;
      font-size: 14px;
    }
    .row span { color: #64748b; }
    .row strong { color: #0f172a; text-align: right; }
    .footer {
      padding: 16px 24px;
      background: #f8fafc;
      font-size: 12px;
      color: #64748b;
      text-align: center;
    }
    @media print {
      body { padding: 0; background: #ffffff; }
      .toolbar { display: none; }
      .ticket-card { border-width: 1.5px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>${
      saveAsPdf
        ? translate('Choose Save as PDF in the print dialog.')
        : translate('Ready to print or save as PDF.')
    }</span>
    <button class="btn" id="print-ticket">${translate('Save PDF / Print')}</button>
  </div>
  <div class="ticket-card">
    <div class="ticket-header">
      <div class="brand">KESH CINEMA</div>
      <div class="code">${esc(b.code)}</div>
    </div>
    <div class="ticket-body">
      <h1>${esc(movieTitle)}</h1>
      <div class="row"><span>${translate('Date & Time')}</span><strong>${formattedDate} · ${formattedTime}</strong></div>
      <div class="row"><span>${translate('Cinema')}</span><strong>${esc(b.name)}</strong></div>
      <div class="row"><span>${translate('Address')}</span><strong>${esc(b.address)}</strong></div>
      <div class="row"><span>${translate('Hall / Audio')}</span><strong>${translate('Hall')} ${esc(b.hall)} · ${esc(b.audio.toUpperCase())}</strong></div>
      <div class="row"><span>${translate('Seats')}</span><strong>${esc(b.seats)}</strong></div>
      <div class="row"><span>${translate('Payment')}</span><strong>${esc(paymentLabel)}</strong></div>
      ${cashbackHtml}
      <div class="row" style="border-bottom:none; font-size:16px; padding-top:14px;">
        <span>${translate('Total Paid')}</span><strong>${formattedPrice}</strong>
      </div>
    </div>
    <div class="footer">${translate('Show this ticket at the entrance · Demo booking (no real payment)')}</div>
  </div>

</body>
</html>`);
  popup.document.close();
  popup.document.getElementById('print-ticket')?.addEventListener('click', () => popup.print());
  popup.focus();
  popup.print();
}

export default function Tickets({ admin = false, code = '', user }: Props) {
  const { lang, t } = useI18n();
  const [rows, setRows] = useState<ExtendedTicket[] | null>(null);
  const [lookupResult, setLookupResult] = useState<ExtendedTicket | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [version, refresh] = useState(0);

  const isGuestView = !admin && user === null;
  const [guestCode, setGuestCode] = useState(code || '');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestBusy, setGuestBusy] = useState(false);

  useEffect(() => {
    if (isGuestView) {
      setRows([]);
      return;
    }
    let active = true;
    api<ExtendedTicket[]>(admin ? 'admin/bookings' : 'bookings')
      .then(data => { if (active) setRows(data); })
      .catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, [version, admin, isGuestView]);

  async function lookupBooking(e: FormEvent) {
    e.preventDefault();
    if (!guestCode.trim() || !guestEmail.trim()) return;
    setGuestBusy(true);
    setLookupError('');
    setLookupResult(null);
    try {
      const found = await api<ExtendedTicket>('guest/booking', 'POST', {
        code: guestCode.trim().toUpperCase(),
        email: guestEmail.trim().toLowerCase()
      });
      setLookupResult(found);
    } catch (ex) {
      setLookupError(message(ex));
    } finally {
      setGuestBusy(false);
    }
  }

  async function cancel(b: ExtendedTicket, isLookup = false) {
    if (!confirm(t('Cancel this booking?') + ' ' + b.code)) return;
    try {
      if (isLookup || isGuestView) {
        await api('guest/booking/cancel', 'POST', {
          code: b.code,
          email: (b.guest_email || guestEmail).trim().toLowerCase()
        });
        if (isLookup) setLookupResult(prev => prev ? { ...prev, cancelled: 1 } : prev);
      } else {
        await api('bookings/' + b.id + '/cancel', 'POST');
        window.dispatchEvent(new Event('kesh:user-updated'));
        refresh(v => v + 1);
      }
      setError('');
    } catch (ex) {
      setError(message(ex));
    }
  }

  const filtered = rows?.filter(r =>
    [r.code, r.email, r.guest_email, r.name, r.en, r.kk, r.ru]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  );

  const renderTicketCard = (b: ExtendedTicket, isLookup = false) => (
    <article key={(isLookup ? 'lookup-' : '') + b.id} className={'ticket panel ' + (b.cancelled ? 'void' : '')}>
      <div className="thumbnail"><Art id={b.art} /></div>
      <div className="ticketbody">
        <strong className="accent">
          {t(b.cancelled ? 'Cancelled' : b.upcoming ? 'Confirmed' : 'Past')} · {b.code}
        </strong>
        <h2>{b[lang]}</h2>
        <div>
          {day(b.starts)} · {time(b.starts)} · {b.audio.toUpperCase()} · {b.name} · {t('Hall')} {b.hall}
        </div>
        <p>{b.address}{admin ? ' · ' + (b.email || b.guest_email || '') : ''}</p>
        <b>{t('Seats')} {b.seats} · {price(b.total)}</b>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.45rem', fontSize: '0.82rem', opacity: 0.85 }}>
          {b.payment_method && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <CreditCard size={13} />
              {b.payment_method.toUpperCase()}
            </span>
          )}
          {((b.cashback_used ?? 0) > 0 || (b.cashback_earned ?? 0) > 0) && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#D4AF37' }}>
              <Wallet size={13} />
              {(b.cashback_used ?? 0) > 0 ? `-${price(b.cashback_used!)} ${t('used')}` : ''}
              {(b.cashback_used ?? 0) > 0 && (b.cashback_earned ?? 0) > 0 ? ' · ' : ''}
              {(b.cashback_earned ?? 0) > 0 ? `+${price(b.cashback_earned!)} ${t('earned')}` : ''}
            </span>
          )}
        </div>
      </div>

      {!b.cancelled && (
        <div className="actions">
          <button
            className="cta"
            onClick={() => printTicketPdf(b, b[lang], day(b.starts), time(b.starts), price(b.total), true)}
          >
            <Download size={17} />{t('Save PDF')}
          </button>
          <button
            className="sub"
            onClick={() => printTicketPdf(b, b[lang], day(b.starts), time(b.starts), price(b.total), false)}
          >
            <Printer size={17} />{t('Print ticket')}
          </button>
          {!!b.upcoming && (
            <button className="quiet" onClick={() => cancel(b, isLookup)}>
              {t('Cancel booking')}
            </button>
          )}
        </div>
      )}
    </article>
  );

  return (
    <section>
      {!admin && <h1>{t('My tickets')}</h1>}

      {!admin && (
        <form
          onSubmit={lookupBooking}
          className="panel"
          style={{
            marginBottom: '2rem',
            padding: '1.5rem 1.75rem',
            borderRadius: '14px',
            border: '1px solid rgba(0, 229, 255, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <TicketCheck size={22} style={{ color: '#00E5FF', flexShrink: 0, marginTop: '0.15rem' }} />
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{t('Find a booking by code')}</h2>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', opacity: 0.78 }}>
                {t('Bought without an account or checking a ticket purchased by someone else? Enter the booking code and checkout email.')}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.85rem',
              alignItems: 'end'
            }}
          >
            <label style={{ margin: 0 }}>
              {t('Booking code')}
              <input
                required
                placeholder="KESH-XXXX"
                value={guestCode}
                onChange={e => setGuestCode(e.target.value)}
                maxLength={32}
              />
            </label>
            <label style={{ margin: 0 }}>
              {t('Email')}
              <input
                required
                type="email"
                placeholder="example@gmail.com"
                value={guestEmail}
                onChange={e => setGuestEmail(e.target.value)}
                maxLength={160}
              />
            </label>
            <button className="cta" disabled={guestBusy} style={{ height: '44px', justifyContent: 'center' }}>
              <Search size={17} />
              {guestBusy ? t('Loading…') : t('Find booking')}
            </button>
          </div>

          {lookupError && <p role="alert" style={{ margin: 0 }}>{t(lookupError)}</p>}
        </form>
      )}

      {lookupResult && (
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem', opacity: 0.85 }}>{t('Found booking')}</h3>
          {renderTicketCard(lookupResult, true)}
        </div>
      )}

      {rows?.some(b => b.code === code && !b.cancelled) && (
        <p className="success">
          <CheckCircle2 size={19} />{t('Booking confirmed')} · {code}
        </p>
      )}
      {error && <p role="alert">{t(error)}</p>}

      {!isGuestView && !!rows?.length && (
        <input
          className="filter"
          type="search"
          placeholder={t('Search tickets')}
          aria-label={t('Search tickets')}
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      )}

      {!rows && !error && <p>{t('Loading…')}</p>}

      {!isGuestView && filtered?.length === 0 && (
        <div className="empty">
          <h2>{t(q ? 'No results' : 'No tickets yet')}</h2>
          <a className="accent" href="#/">{t('Movies')}</a>
        </div>
      )}

      {filtered?.map(b => renderTicketCard(b, false))}
    </section>
  );
}