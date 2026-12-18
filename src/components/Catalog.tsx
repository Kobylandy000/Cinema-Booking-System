import Trailer from './Trailer';
import films from '../media.json';
import {useEffect,useState} from 'react';
import {
  ArrowLeft, ArrowRight, ChevronLeft, ChevronRight,
  Clock, MapPin, Search, Ticket,
  UserRound, GraduationCap, Baby, Plus, X
} from 'lucide-react';
import {useI18n} from '@/i18n';
import {api,day,time,price,message} from '@/lib/bookingApi';
import type {Movie,Screening,Catalog as Data,User} from '@/types/ticketing';
import Art from './Art';
import SeatPicker from './SeatPicker';
import Payment, {type PaymentMethod} from './Payment';
import {genres, splitGenres} from '@/types/ticketing';
import {createPortal} from 'react-dom';

function Meta({movie:m}:{movie:Movie}){
  const {t}=useI18n();
  return <div className="meta">{films[m.art-6]&&<><span>{films[m.art-6].year}</span><i/></>}<span>
  {splitGenres(m.genre).map(g => t(g)).join(' · ')}
</span><i/><Clock size={14}/>{m.minutes} {t('min')}<i/><span className="age">{m.age}+</span></div>
}

function Featured({movies}:{movies:Movie[]}){
  const {t,lang}=useI18n();
  const [slide,go]=useState(0);
  const m=movies[slide%movies.length];
  if(!m)return null;
  return <section className="hero">
    <Art key={m.art} id={m.art} wide/>
    <div className="copy">
      <div className="kicker">{t('Featured film')}</div>
      <h1>{m[lang]}</h1><Meta movie={m}/>
      <a href={'#/movie/'+m.id} className="cta"><Ticket size={19}/>{t('Book tickets')}</a>
    </div>
    {movies.length>1&&<div className="pager">
      <div className="dots">{movies.map((f,i)=><button key={f.id} aria-label={f[lang]} aria-pressed={i===slide%movies.length} onClick={()=>go(i)}/>)}</div>
      <button aria-label={t('Previous')} onClick={()=>go((slide+movies.length-1)%movies.length)}><ChevronLeft/></button>
      <button aria-label={t('Next')} onClick={()=>go((slide+1)%movies.length)}><ChevronRight/></button>
    </div>}
  </section>
}

export function Browse({data,initialQuery=''}:{data:Data;initialQuery?:string}){
  const {t, lang, locale} = useI18n();
  const [q,search]=useState(initialQuery),[venue,choose]=useState(0),[date,setDate]=useState('');
  const [selectedGenres, setSelectedGenres] =
  useState<string[]>([]);

function toggleGenre(genre: string) {
  setSelectedGenres(prev =>
    prev.includes(genre)
      ? prev.filter(item => item !== genre)
      : [...prev, genre]
  );
}
  const query=q.trim().toLowerCase().replace(/ё/g,'е').replace('intelsteller','interstellar');
  const days = [
  ...new Set(
    data.screenings
      .filter(s => !venue || s.cinema_id === venue)
      .map(s => s.starts.slice(0, 10))
  )
].sort();

const activeDate = venue
  ? (days.includes(date) ? date : days[0] || '')
  : date;

const selectedCinema = data.cinemas.find(
  c => c.id === venue
);
  const results = data.movies
  .filter(m =>
    selectedGenres.length === 0 ||
    splitGenres(m.genre).some(
      g => selectedGenres.includes(g)
    )
  )
  .map(m => {
    const title = [
  m.en, String(films[m.art-6]?.year??""),
  m.kk,
  m.ru,
  ...splitGenres(m.genre),
  ...splitGenres(m.genre).map(g => t(g))
].some(v =>
  v.toLowerCase().replace(/ё/g,'е').includes(query)
);
    const shows=data.screenings.filter(s=>{
      if (
  s.movie_id !== m.id ||
  !s.starts.startsWith(activeDate) ||
  (venue && venue !== s.cinema_id)
) return false;
      const c=data.cinemas.find(c=>c.id===s.cinema_id)!;
      return title||c.name.toLowerCase().includes(query)||time(s.starts).includes(query)||s.starts.slice(0,10)===query
    });
    return {m,shows}
  }).filter(r=>r.shows.length);
  const filtered = !!(
  query ||
  date ||
  venue ||
  selectedGenres.length
);
  return <>
    {!filtered&&<Featured movies={results.map(r=>r.m).slice(0,6)}/>}
    <div className="toolbar">
      <h2>{t(filtered?'Search results':'Now showing')} <small>{results.length}</small></h2>
      <div className="search"><Search size={19}/><input type="search" placeholder={t('Movie, cinema or time')} aria-label={t('Search')} value={q} onChange={e=>search(e.target.value)}/></div>
      <details className="genre-filter">

  <summary
    className="genre-filter-button"
    aria-label={t('Genres')}
  >

    <span>
      {selectedGenres.length === 0
        ? t('All genres')
        : selectedGenres.length === 1
          ? t(selectedGenres[0])
          : `${t('Genres')}: ${selectedGenres.length}`
      }
    </span>

    <ChevronRight
      className="genre-arrow"
      size={16}
    />

  </summary>

  <div className="genre-dropdown">

    <div className="genre-dropdown-header">

      <strong>{t('Genres')}</strong>

      <button
        type="button"
        onClick={() => setSelectedGenres([])}
      >
        {t('Clear')}
      </button>

    </div>

    <label className="genre-checkbox">

      <input
        type="checkbox"
        checked={selectedGenres.length === 0}
        onChange={() => setSelectedGenres([])}
      />

      <span>{t('All genres')}</span>

    </label>

    <div className="genre-divider"/>

    {genres.map(genre => (

      <label
        className="genre-checkbox"
        key={genre}
      >

        <input
          type="checkbox"
          checked={selectedGenres.includes(genre)}
          onChange={() => toggleGenre(genre)}
        />

        <span>{t(genre)}</span>

      </label>

    ))}

  </div>

</details>
      <select aria-label={t('Cinema')} value={venue} onChange={e=>choose(+e.target.value)}>
        <option value="0">{t('All cinemas')}</option>{data.cinemas.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select
  aria-label={t('Date')}
  value={activeDate}
  onChange={e => setDate(e.target.value)}
>

  {!venue && (
    <option value="">
      {t('All dates')}
    </option>
  )}

  {days.map(d => (
    <option key={d} value={d}>
      {day(d)}
    </option>
  ))}

</select>
    </div>
    {filtered&&<button className="accent reset" onClick={() => {
  choose(0);
  search('');
  setDate('');
  setSelectedGenres([]);
}}>{t('Clear filters')}</button>}
    {venue ? (

  /* ==================================
     CINEMA SCHEDULE VIEW
  ================================== */

  <section className="cinema-schedule-view">

    {/* Расписание тақырыбы */}

    <div className="cinema-schedule-heading">

      <h1>{t('Schedule')}</h1>

      <div className="selected-cinema-info">

        <MapPin size={20}/>

        <div>

          <strong>{selectedCinema?.name}</strong>

          <small>{selectedCinema?.address}</small>

        </div>

      </div>

    </div>


    {/* Даталар */}

    <div className="cinema-schedule-dates">

      {days.map(d => {

        const dateObject = new Date(d + 'T12:00:00');

        const weekday = dateObject.toLocaleDateString(
          locale,
          {weekday: 'long'}
        );

        const dateText = dateObject.toLocaleDateString(
          locale,
          {
            day: 'numeric',
            month: 'long'
          }
        );

        return (

          <button

            key={d}

            className={
              'cinema-date-button ' +
              (activeDate === d ? 'selected-date' : '')
            }

            onClick={() => setDate(d)}

            aria-pressed={activeDate === d}

          >

            <strong>{weekday}</strong>

            <span>{dateText}</span>

          </button>

        );

      })}

    </div>


    {/* Фильмдер табылмаса */}

    {results.length === 0 && (

      <p className="empty">

        {t('No results')}

      </p>

    )}


    {/* Фильмдер және сеанстар */}

    <div className="cinema-schedule-list">

      {results.map(({m, shows}) => (

        <article
          className="cinema-schedule-row"
          key={m.id}
        >

          {/* Сол жақ: фильм туралы ақпарат */}

          <div className="cinema-schedule-movie">

            <a
              className="cover schedule-poster"
              href={'#/movie/' + m.id}
              aria-label={m[lang]}
            >

              <Art id={m.art}/>

            </a>

            <div className="schedule-movie-info">

              <div className="schedule-movie-badges">

                <span>{t('Movie')}</span>

                <span>{m.age}+</span>

              </div>

              <a
                className="schedule-movie-title"
                href={'#/movie/' + m.id}
              >

                <h3>{m[lang]}</h3>

              </a>

              <p className="schedule-movie-genres">

                {splitGenres(m.genre)
                  .map(g => t(g))
                  .join(', ')}

              </p>

              <div className="schedule-movie-duration">

                <Clock size={15}/>

                {m.minutes} {t('min')}

              </div>

            </div>

          </div>


          {/* Оң жақ: барлық сеанстар */}

          <div className="cinema-schedule-times">

            {[...shows]
              .sort((a, b) =>
                a.starts.localeCompare(b.starts)
              )
              .map(s => (

                <a

                  key={s.id}

                  className="schedule-time-button"

                  href={
                    '#/movie/' +
                    m.id +
                    '/' +
                    s.id
                  }

                >

                  <strong>

                    {time(s.starts)}

                  </strong>

                  <span>

                    {t('Hall')} {s.hall}

                  </span>

                  <small>

                    {s.audio.toUpperCase()}

                  </small>

                </a>

              ))}

          </div>

        </article>

      ))}

    </div>

  </section>

) : (

  /* ==================================
     ORIGINAL MOVIE CARDS
  ================================== */

  <>

    {results.length === 0 && (

      <p className="empty">

        {t('No results')}

      </p>

    )}

    <div className="cards">

      {results.map(({m, shows}) => {

        const first = shows[0].starts.slice(0, 10);

        const shown = shows
          .filter(s => s.starts.startsWith(first))
          .slice(0, 4);

        return (

          <article key={m.id} className="film">

            <a
              className="filmInfo"
              href={'#/movie/' + m.id}
            >

              <div className="cover">

                <Art id={m.art}/>

              </div>

              <div className="between">

                <h3>{m[lang]}</h3>

                <ArrowRight size={20}/>

              </div>

              <Meta movie={m}/>

            </a>

            <p>

              {first === data.now.slice(0, 10)
                ? t('Today')
                : day(first)}

              {' · '}

              {t('From')} {price(TICKET_PRICES.child)}

            </p>

            <div className="times">

              {shown.map(s => (

                <a
                  key={s.id}
                  className="chip"
                  href={
                    '#/movie/' +
                    m.id +
                    '/' +
                    s.id
                  }
                >

                  {time(s.starts)}

                  <small>

                    {s.audio.toUpperCase()}

                  </small>

                </a>

              ))}

            </div>

          </article>

        );

      })}

    </div>

  </>

)}
  </>
}

const TICKET_PRICES = {
  adult: 2000,
  student: 1600,
  child: 1200,
  standard: 8000
};

type TicketKind = keyof typeof TICKET_PRICES;

const TICKET_TYPES = [
  {
    id: 'adult',
    label: 'Adult',
    icon: UserRound
  },
  {
    id: 'student',
    label: 'Student',
    icon: GraduationCap
  },
  {
    id: 'child',
    label: 'Child (3–12 years)',
    icon: Baby
  },
  {
    id: 'standard',
    label: 'Standard (16+)',
    icon: Ticket
  }
] as const;
function isVipSeat(seat: string) {
  return seat.startsWith('G') ||
         seat.startsWith('H');
}
function Reserve({show, user, movie, cinemaName}: {
  show: Screening;
  user: User | null;
  movie: Movie;
  cinemaName: string;
}) {
  const {t} = useI18n();
  const [checkout, setCheckout] = useState(false);

  const draft = 'draft-types-' + show.id;

  const [choices, setChoices] =
    useState<Record<string, TicketKind>>(() => {
      try {
        return JSON.parse(
          sessionStorage.getItem(draft) || '{}'
        );
      } catch {
        return {};
      }
    });

  const [pendingSeat, setPendingSeat] =
    useState<string | null>(null);
    
  const [lateWarningAccepted, setLateWarningAccepted] =
  useState(false);

const [ticketWarning, setTicketWarning] =
  useState<'student' | 'child' | null>(null);

// Фильмнің басталу және аяқталу уақытын есептеу

const [startHour, startMinute] =
  show.starts.slice(11, 16).split(':').map(Number);

const startMinutes = startHour * 60 + startMinute;

const endMinutes = startMinutes + movie.minutes;

// 22:00 = 1320 минут

const showLateWarning =
  endMinutes > 22 * 60 && !lateWarningAccepted;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const seats = Object.keys(choices);

  // Жалпы бағаны есептеу
  const total = Object.values(choices).reduce(
    (sum, kind) => sum + TICKET_PRICES[kind],
    0
  );

  useEffect(() => {
    if (user) {
      try {
        sessionStorage.removeItem(draft);
      } catch {
        /* Storage disabled */
      }
    }
  }, [user, draft]);

  // Орынды басқан кезде
  function changeSeats(next: string[]) {
    const added = next.find(
      id => !seats.includes(id)
    );

    if (added) {
      setPendingSeat(added);
      return;
    }

    setChoices(prev =>
      Object.fromEntries(
        Object.entries(prev).filter(
          ([id]) => next.includes(id)
        )
      )
    );
  }

  function requestTicket(kind: TicketKind) {

  if (!pendingSeat) return;

  if (kind === 'student' || kind === 'child') {

    setTicketWarning(kind);

    return;

  }

  chooseTicket(kind);

}


function confirmTicketWarning() {

  if (!ticketWarning) return;

  chooseTicket(ticketWarning);

  setTicketWarning(null);

}
  // Билет түрін таңдау
  function chooseTicket(kind: TicketKind) {
    if (!pendingSeat || seats.length >= 8) return;
    if (
  isVipSeat(pendingSeat) !==
  (kind === 'standard')
) return;

    setChoices(prev => ({
      ...prev,
      [pendingSeat]: kind
    }));

    setPendingSeat(null);
  }

// Open payment page

function goNext() {

  if (!seats.length) return;

  if (!user) {

    try {
      sessionStorage.setItem(
        draft,
        JSON.stringify(choices)
      );
    } catch {
      /* Storage disabled */
    }

    location.hash = '#/login';
    return;
  }

  setError('');
  setCheckout(true);

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}


// Confirm booking after demo payment

async function submit(
  method: PaymentMethod,
  email: string | null
): Promise<{emailSent: boolean | null} | null> {

  if (!user || !seats.length || busy) return null;

  setBusy(true);
  setError('');

  try {

    // Броньды деректер базасына сақтау

    const res = await api<{
      id: number;
      code: string;
    }>(
      'bookings',
      'POST',
      {
        ...show,
        screening_id: show.id,
        seats,
        ticket_types: choices,
        payment_method: method
      }
    );

    let emailSent: boolean | null = null;

    // Email таңдалған жағдайда билет жіберу

    if (email) {

      try {

        const result = await api<{sent: boolean}>(
          'bookings/' + res.id + '/email',
          'POST',
          {email}
        );

        emailSent = result.sent;

      } catch {

        emailSent = false;

      }

    }

    // Бронь сәтті жасалды

    return {emailSent};

  } catch (e) {

    setError(message(e));
    setCheckout(false);
    setReload(n => n + 1);

    return null;

  } finally {

    setBusy(false);

  }

}
  if (checkout && user) {

  return (

    <Payment
      movie={movie}
      show={show}
      cinemaName={cinemaName}

      items={seats.map(seat => ({

        seat,

        label: TICKET_TYPES.find(
          item => item.id === choices[seat]
        )!.label,

        amount: TICKET_PRICES[choices[seat]]

      }))}

      total={total}

      userEmail={user.email}

      busy={busy}

      onPay={submit}

      onCancel={() => {

        setCheckout(false);

        requestAnimationFrame(() => {
          document.querySelector('.booking')
            ?.scrollIntoView({behavior: 'smooth'});
        });

      }}

    />

  );

}
  return <>
  {/* LATE SCREENING WARNING */}

{showLateWarning && createPortal(

  <div className="cinema-warning-overlay">

    <div
      className="late-warning-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('Attention!')}
    >

      <h2>{t('Attention!')}</h2>

      <p>
        {t('Late screening warning')}
      </p>

      <button
        type="button"
        className="late-warning-button"
        autoFocus
        onClick={() =>
          setLateWarningAccepted(true)
        }
      >

        {t('Continue')}

      </button>

    </div>

  </div>,

  document.body

)}
{/* STUDENT AND CHILD TICKET WARNING */}

{ticketWarning && createPortal(

  <div className="cinema-warning-overlay">

    <div
      className="ticket-warning-modal"
      role="dialog"
      aria-modal="true"
      aria-label={
        t(ticketWarning === 'student'
          ? 'Student ticket warning'
          : 'Child ticket warning')
      }
    >

      <div className="ticket-warning-icon">
        !
      </div>

      <h2>

        {t(
          ticketWarning === 'student'
            ? 'Student ticket warning'
            : 'Child ticket warning'
        )}

      </h2>

      <p>

        {t(
          ticketWarning === 'student'
            ? 'Student ticket requirement'
            : 'Child ticket requirement'
        )}

      </p>

      <button
        type="button"
        className="ticket-warning-button"
        onClick={confirmTicketWarning}
        autoFocus
      >

        {t('Close')}

      </button>

    </div>

  </div>,

  document.body

)}
    <div className="seat-area">

      <SeatPicker
        tier={show}
        selectedIds={seats}
        onChange={changeSeats}
        maxSeats={8}
        reloadKey={reload}
      />

      {pendingSeat && !ticketWarning && (
        <div
          className="ticket-popup-overlay"
          onClick={() => setPendingSeat(null)}
        >
          <div
            className="ticket-popup"
            role="dialog"
            aria-label={t('Choose ticket type')}
            onClick={e => e.stopPropagation()}
          >

            <div className="popup-header">
              <div>
                <h3>{t('Choose ticket type')}</h3>
                <small>
                  {t('Seats')} · {pendingSeat}
                </small>
              </div>

              <button
                onClick={() => setPendingSeat(null)}
                aria-label={t('Close')}
              >
                <X size={20}/>
              </button>
            </div>

            {TICKET_TYPES.filter(item =>
  isVipSeat(pendingSeat ?? '')
    ? item.id === 'standard'
    : item.id !== 'standard'
).map(item => {
  const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  className={
                    'ticket-option ' + item.id
                  }
                  onClick={() => requestTicket(item.id)}
                >
                  <div className="ticket-type-icon">
                    <Icon size={24}/>
                  </div>

                  <div className="ticket-option-info">
                    <strong>
                      {price(TICKET_PRICES[item.id])}
                    </strong>

                    <small>{t(item.label)}</small>
                  </div>

                  <span className="ticket-add">
                    <Plus size={22}/>
                  </span>
                </button>
              );
            })}

          </div>
        </div>
      )}
    </div>

    <aside className="summary panel">

      <h3>{t('Your booking')}</h3>

      <p>
        {day(show.starts)} · {time(show.starts)}
      </p>

      <div>
        {t('Hall')} {show.hall} ·
        {' '}{show.audio.toUpperCase()}
      </div>

      <p>
        {t('Seats')} · {seats.join(', ') || '–'}
      </p>

      <hr/>

      {TICKET_TYPES.map(item => {
        const count = Object.values(choices)
          .filter(kind => kind === item.id).length;

        if (!count) return null;

        return (
          <div className="ticket-summary-row"
               key={item.id}>
            <span>
              {t(item.label)} × {count}
            </span>

            <b>
              {price(TICKET_PRICES[item.id] * count)}
            </b>
          </div>
        );
      })}

      <hr/>

      <div className="between">
        <span>{t('Total')}</span>
        <h3 className="booking-total">
          {price(total)}
        </h3>
      </div>

      {error && (
        <p role="alert">{t(error)}</p>
      )}

      <button
        className="cta full"
        onClick={goNext}
        disabled={busy || !seats.length}
      >
        {t('Next')}
        <ArrowRight size={17}/>
      </button>

      <small>
        {t('Local demo · No real payments')}
      </small>

    </aside>
  </>;
}

export function Detail({
  data,
  mid,
  sid,
  user
}: Props & {data: Data}) {

  const {t, lang} = useI18n();

  const m = data.movies.find(
    movie => movie.id === mid
  );

  const shows = data.screenings.filter(
    show => show.movie_id === mid
  );

  const s = shows.find(
    show => show.id === sid
  );

  const [selectedDate, setSelectedDate] =
    useState(
      s?.starts.slice(0, 10) ||
      shows[0]?.starts.slice(0, 10) ||
      ''
    );

  const dates = [
    ...new Set(
      shows.map(v => v.starts.slice(0, 10))
    )
  ];

  const date = dates.includes(selectedDate)
    ? selectedDate
    : dates[0];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mid, sid]);

  if (!m || !shows.length) {

    return (
      <div className="empty">

        <p>{t('No screenings')}</p>

        <a href="#/">
          {t('Movies')}
        </a>

      </div>
    );

  }


  /* ==========================
     CINEMA HALL PAGE
  ========================== */

  if (s) {

    const cinema = data.cinemas.find(
      c => c.id === s.cinema_id
    );

    return <>

      <a
        className="back"
        href={'#/movie/' + mid}
        onClick={() =>
          setSelectedDate(s.starts.slice(0, 10))
        }
      >

        <ArrowLeft size={18}/>

        {t('Previous')}

      </a>


      {/* Movie information */}

      <section className="hall-movie">

        <div className="cover hall-poster">

          <Art id={m.art}/>

        </div>

        <div className="hall-movie-info">

          <div className="hall-movie-tags">

  {splitGenres(m.genre).map(genre => (
    <span key={genre}>
      {t(genre)}
    </span>
  ))}

  <span>{m.age}+</span>

</div>

          <h1>{m[lang]}</h1>

          <Trailer art={m.art}/>
          <div className="hall-cinema">

            <MapPin size={18}/>

            {cinema?.name}

          </div>

          <p>

            {day(s.starts)} · {time(s.starts)}

            {' · '}

            {t('Hall')} {s.hall}

            {' · '}

            {s.audio.toUpperCase()}

          </p>

        </div>

      </section>


      {/* Seats and booking summary */}

      <div className="booking">

        <Reserve

          key={s.id}

          show={s}

          user={user}

          movie={m}

          cinemaName={cinema?.name || ''}

        />

      </div>

    </>;

  }


  /* ==========================
     MOVIE AND SCHEDULE PAGE
  ========================== */

  return <>

    <a className="back" href="#/">

      <ArrowLeft size={18}/>

      {t('Movies')}

    </a>


    {/* Movie information */}

    <section className="details">

      <div className="cover">

        <Art id={m.art}/>

      </div>

      <div>

        <h1>{m[lang]}</h1>

        <Meta movie={m}/>

        <p>{m[`plot_${lang}`]}</p>
        <Trailer art={m.art}/>

      </div>

    </section>


    {/* Dates */}

    <div className="datebar">

      {dates.map(d => (

        <button

          key={d}

          className={
            date === d ? 'chosen' : ''
          }

          onClick={() => setSelectedDate(d)}

        >

          {day(d)}

        </button>

      ))}

    </div>


    {/* Cinemas and screenings */}

    <div className="schedule">

      {data.cinemas.map(c => {

        const list = shows.filter(
          v =>
            v.cinema_id === c.id &&
            v.starts.startsWith(date)
        );

        if (!list.length) return null;

        return (

          <div key={c.id} className="venue">

            <div>

              <b>

                <MapPin size={16}/>

                {' '}{c.name}

              </b>

              <p>{c.address}</p>

            </div>

            <div className="times">

              {list.map(v => (

                <a

                  className="chip"

                  key={v.id}

                  href={
                    '#/movie/' +
                    mid +
                    '/' +
                    v.id
                  }

                >

                  {time(v.starts)}

                  {' · '}

                  {v.audio.toUpperCase()}

                  {' · '}

                  {t('From')} {
                    price(TICKET_PRICES.child)
                  }

                  {' · '}

                  {t('Hall')} {v.hall}

                </a>

              ))}

            </div>

          </div>

        );

      })}

    </div>

  </>;

}
type Props={user:User|null;mid:number;sid:number};
export default function Catalog(props:Props){
  const {t}=useI18n();
  const [data,setData]=useState<Data>(),[err,setErr]=useState('');
  useEffect(()=>{
    let active=true;
    api<Data>('catalog').then(d=>{if(active)setData(d)}).catch(e=>setErr(message(e)));
    return ()=>{active=false}
  },[]);
  if(err)return <p role="alert">{t(err)}</p>;
  if(!data)return <p>{t('Loading…')}</p>;
  return props.mid?<Detail data={data} {...props}/>:<Browse data={data}/>
}
