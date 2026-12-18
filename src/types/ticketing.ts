import type { Lang } from '@/i18n';

export type User = {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'customer';
  cashback?: number;
};

export type Cinema = {
  id: number;
  name: string;
  address: string;
};

export type Titles = Record<Lang, string>;

export type Movie = Titles &
  Record<`plot_${Lang}`, string> & {
    id: number;
    genre: string;
    minutes: number;
    age: number;
    art: number;
  };

export type Screening = {
  id: number;
  movie_id: number;
  cinema_id: number;
  hall: number;
  starts: string;
  price: number;
  free: number;
  audio: Lang;
};

export type Catalog = {
  movies: Movie[];
  cinemas: Cinema[];
  screenings: Screening[];
  now: string;
};

export type Ticket = Titles &
  Pick<Screening, 'starts' | 'hall' | 'audio'> &
  Cinema & {
    id: number;
    code: string;
    seats: string;
    total: number;
    email: string;
    art: number;
    cancelled: number;
    upcoming: number;
    payment_method?: string;
    cashback_used?: number;
    cashback_earned?: number;
    guest_email?: string | null;
  };

export type Seat = {
  id: string;
  row: string;
  row_no: number;
  seat: number;
  taken: boolean;
};

export type TicketTier = Pick<Screening, 'id'>;

export const genres = [
  'Sci-fi',
  'Action',
  'Adventure',
  'Romance',
  'Thriller',
  'Animation',
  'Drama',
  'Comedy',
  'Horror',
  'Family',
  'Crime',
];

export function splitGenres(value: string = '') {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}