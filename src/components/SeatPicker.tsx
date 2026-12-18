import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchTierSeats } from '@/lib/bookingApi';
import type { Seat, TicketTier } from '@/types/ticketing';

import { t, useI18n } from '@/i18n';
interface SeatPickerProps {
  tier: TicketTier;
  /** How many seats the customer may pick in total. */
  maxSeats: number;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  /** Change this number to force a fresh load of the seat map (e.g. after a "seats taken" error). */
  reloadKey?: number;
}

const seatLabel = (seat: Seat) =>
  `${t('Row')} ${seat.row_no}, ${t('Seat')} ${seat.seat}`;

export default function SeatPicker({ tier, maxSeats, selectedIds, onChange, reloadKey = 0 }: SeatPickerProps) {
  useI18n(); // re-render when the language changes
  const [seats, setSeats] = useState<Seat[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [manualReload, setManualReload] = useState(0);

  // Latest selection/callback for the loader, without re-running it on every click.
  const selectedRef = useRef(selectedIds);
  const onChangeRef = useRef(onChange);
  selectedRef.current = selectedIds;
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    fetchTierSeats(tier.id)
      .then((list) => {
        if (cancelled) return;
        setSeats(list);
        setStatus('ready');
        // Drop chosen seats that somebody else has taken in the meantime.
        const free = new Set(list.filter((s) => !s.taken).map((s) => s.id));
        const stillFree = selectedRef.current.filter((id) => free.has(id));
        if (stillFree.length !== selectedRef.current.length) onChangeRef.current(stillFree);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : 'Server unavailable');
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [tier.id, reloadKey, manualReload]);

  const rows = useMemo(() => {
    const byRow = new Map<number, { label: string; seats: Seat[] }>();
    for (const seat of seats) {
      let row = byRow.get(seat.row_no);
      if (!row) {
        row = {
  label: String(seat.row_no),
  seats: []
};
        byRow.set(seat.row_no, row);
      }
      row.seats.push(seat);
    }
    return [...byRow.entries()].sort((a, b) => a[0] - b[0]).map(([, row]) => row);
  }, [seats]);

  const freeCount = useMemo(() => seats.filter((s) => !s.taken).length, [seats]);
  const byId = useMemo(() => new Map(seats.map((s) => [s.id, s])), [seats]);

  function toggle(seat: Seat) {
    if (seat.taken) return;
    if (selectedIds.includes(seat.id)) {
      onChange(selectedIds.filter((id) => id !== seat.id));
    } else if (selectedIds.length < maxSeats) {
      onChange([...selectedIds, seat.id]);
    }
  }

  if(status==='loading')return <p role="status"><Loader2/>{t('Loading…')}</p>;
  if(status==='error')return <div role="alert"><AlertCircle/>{t(errorMessage)}
    <button onClick={()=>setManualReload(n=>n+1)}>{t('Refresh')}</button></div>;
  return <section className="map panel">
    <div className="between">
      <b>{t('Choose your seats')}</b>
      <button className="quiet" onClick={()=>setManualReload(n=>n+1)}><RefreshCw size={15}/>{t('Refresh')}</button>
    </div>
    <p>{t('Free')} {freeCount} · {t('Maximum')} {maxSeats}</p>
    <div className="screen">{t('Screen')}</div>
    <div className="gridseats" role="group" aria-label={t('Seats')}>
      {rows.map(row => <div
  className={
    'seatrow ' +
    (Number(row.label) >= 7
      ? 'vip-row vip-row-' + row.label
      : 'regular-row')
  }
  key={row.label}
>
        <small>{row.label}</small>
        {row.seats.map(seat=>{
          const selected=selectedIds.includes(seat.id);
          return <button key={seat.id} type="button"
            className={
  (seat.taken
    ? 'taken'
    : selected
      ? 'picked'
      : '')
  + (seat.row_no >= 7 ? ' vip' : '')
}
            disabled={seat.taken||(!selected&&selectedIds.length>=maxSeats)}
            aria-label={seatLabel(seat)+(seat.taken?' '+t('Taken'):'')}
            aria-pressed={selected} onClick={()=>toggle(seat)}>{seat.seat}</button>
        })}
        <small>{row.label}</small>
      </div>)}
    </div>
    <div className="legend">
  <span>{t('Free')}</span>
  <span>{t('Your choice')}</span>
  <span>{t('Taken')}</span>
  <span>VIP</span>
</div>
    {!!selectedIds.length&&<p className="between">{selectedIds.map(id=>byId.get(id)).map(s=>s&&seatLabel(s)).join(', ')}
      <button onClick={()=>onChange([])}>{t('Clear')}</button></p>}
  </section>
}
