# Architecture and source acknowledgement

## Local request flow

The launcher installs private Python dependencies when needed. Flask serves the Vite build and JSON endpoints from the same loopback origin. React keeps the current screen in the URL hash. Only the server reads and writes the SQLite file. Film artwork is cached locally after the initial online download.

| File | Responsibility |
|---|---|
| `run.py` | Dependency setup, local startup, tests and admin password reset |
| `backend/app.py` | JSON routes, validation, authorization, sessions, cashback ledger and transactions |
| `backend/schema.sql` | Core tables, keys, seat constraint, `cashback_ledger` and cancellation trigger |
| `backend/seed.py` | Initial admin, two fictional cinemas, movies and sample schedule |
| `src/App.tsx` | Navigation, Kesh logo, light/dark theme styling, account state and consumer footer |
| `src/components/Account.tsx` | Sign in, registration, animated logo panel, profile settings and cashback history |
| `src/components/Catalog.tsx` | Film details, multi-genre filter dropdown with active chips and local screening search |
| `src/components/SeatPicker.tsx` | Seat availability, selection and refresh |
| `src/components/Payment.tsx` | Checkout flow, multi-method payment simulation and Kesh Bonus redemption |
| `src/components/Tickets.tsx` | Bookings list, guest lookup by code, PDF/print export and cancellation |
| `src/components/Admin.tsx` | Catalogue CRUD, roles and booking administration |
| `src/i18n` | English text keys, Kazakh and Russian dictionaries and browser preference |

## Main routes

| Method and path | Access |
|---|---|
| `GET /api/catalog`, `GET /api/screenings/{id}/seats` | Public |
| `POST /api/guest/booking`, `POST /api/guest/booking/cancel` | Guest lookup and cancellation by code + email |
| `POST /api/register`, `POST /api/login`, `POST /api/logout` | Account actions |
| `GET /api/me`, `PUT /api/me` | Current session and authenticated profile editing |
| `GET /api/cashback` | Current user cashback ledger history |
| `GET /api/bookings`, `POST /api/bookings` | Current user (plus guest bookings) |
| `POST /api/bookings/{id}/email` | Current user ticket email dispatch (when SMTP is configured) |
| `POST /api/bookings/{id}/cancel` | Owner or administrator before the screening |
| `GET /api/admin/catalog`, `GET /api/admin/bookings` | Administrator |
| `POST /api/admin/{kind}`, `PUT` or `DELETE /api/admin/{kind}/{id}` | Administrator, for movies, cinemas and screenings |
| `GET /api/admin/users`, `PUT /api/admin/users/{id}` | Administrator, with self and original admin role protection |

Passwords use Werkzeug hashes. The signed session (`kesh_session`) contains an account ID and version. Changing a role or password invalidates earlier sessions for that account. Requests that change data require the application header and an allowed origin. The server calculates ticket totals, 10% Kesh Bonus earnings, and cashback redemptions from stored prices. A transaction and a partial unique index protect seats. A linked screening cannot be edited or deleted after a booking. A movie's running time cannot change while screenings depend on it. Hall capacity is fixed at 110.

## Scope and sources

This classroom prototype serves one local machine. The database is a local file without separate file encryption. Use test details. Do not expose this development server to the public internet. The project has no live payment or mail service. It does not import cloud accounts or past reservations.

AI assistance supported code adaptation, automated checks, fictional film artwork and the English presentation. The real film titles use fictional schedules, locations and prices. The competitor discussion refers to [Kino.kz](https://kino.kz/en), [its app description](https://play.google.com/store/apps/details?id=kz.beemobile.kino) and the [Ticketon cinema guide](https://ticketon.kz/cinema). Python wheel archives contain their own license information. See `THIRD_PARTY.txt` for bundled JavaScript notices.