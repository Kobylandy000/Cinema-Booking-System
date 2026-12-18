# Architecture and source acknowledgement

## Local request flow

The launcher installs private Python dependencies when needed. Flask serves the Vite build and JSON endpoints from the same loopback origin. React keeps the current screen in the URL hash. Only the server reads and writes the SQLite file. Film artwork is cached locally after the initial online download.

| File | Responsibility |
|---|---|
| run.py | Dependency setup, local startup, tests and admin password reset |
| backend/app.py | JSON routes, validation, authorization, sessions and transactions |
| backend/schema.sql | Six tables, keys, seat constraint and cancellation trigger |
| backend/seed.py | Initial admin, two fictional cinemas, movies and sample schedule |
| src/App.tsx | Navigation and account state |
| src/components/Catalog.tsx | Film details and local filtering of future screenings by title, venue, date and time |
| src/components/SeatPicker.tsx | Seat availability, selection and refresh |
| src/components/Admin.tsx | Catalogue CRUD, roles and booking administration |
| src/i18n | English text keys, Kazakh and Russian dictionaries and browser preference |

## Main routes

| Method and path | Access |
|---|---|
| GET /api/catalog, GET /api/screenings/{id}/seats | Public |
| POST /api/register, POST /api/login, POST /api/logout | Account actions |
| GET /api/me, PUT /api/me | Current session and authenticated profile editing |
| GET /api/bookings, POST /api/bookings | Current user |
| POST /api/bookings/{id}/cancel | Owner or administrator before the screening |
| GET /api/admin/catalog, GET /api/admin/bookings | Administrator |
| POST /api/admin/{kind}, PUT or DELETE /api/admin/{kind}/{id} | Administrator, for movies, cinemas and screenings |
| GET /api/admin/users, PUT /api/admin/users/{id} | Administrator, with self and original admin role protection |

Passwords use Werkzeug hashes. The signed session contains an account ID and version. Changing a role or password invalidates earlier sessions for that account. Requests that change data require the application header and an allowed origin. The server calculates ticket totals from the stored price. A transaction and a partial unique index protect seats. A linked screening cannot be edited or deleted after a booking. A movie's running time cannot change while screenings depend on it. Hall capacity is fixed at 110.

## Scope and sources

This classroom prototype serves one local machine. The database is a local file without separate file encryption. Use test details. Do not expose this development server to the public internet. The project has no live payment or mail service. It does not import cloud accounts or past reservations.

The starting point was the user-provided local copy of [Kesh by ayozzzn and contributors](https://github.com/ayozzzn/ticket-booking-system). The original README credits ayozzzn, Aiaulym-E, ailmwxz, turarbekova-dinara and ElypMakpal. This edition adapts the React entry point, language provider, language control, hash routing, seat picker and build configuration. It replaces the multi-event booking flow, Express backend and Supabase integration. The original authors did not prepare the new version. Check the original repository's permissions before redistributing adapted code publicly.

AI assistance supported code adaptation, automated checks, fictional film artwork and the English presentation. The real film titles use fictional schedules, locations and prices. The competitor discussion refers to [Kino.kz](https://kino.kz/en), [its app description](https://play.google.com/store/apps/details?id=kz.beemobile.kino) and the [Ticketon cinema guide](https://ticketon.kz/cinema). Python wheel archives contain their own license information. See THIRD_PARTY.txt for bundled JavaScript notices.
