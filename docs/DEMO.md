# Kesh assessment guide

## Exam checklist

| Section | Points available | Evidence |
|---|---:|---|
| Presentation | 15 | Slides 1–6 cover the topic, aim, five objectives, two competitors, SWOT, three actors with 15 use cases and seven database entities with primary and foreign keys. Slides 7–8 cover consistency and the live demo. |
| More than five functions | 10 | Registration, login, profile editing, browsing dates, seat selection, booking, Kesh Bonus cashback, ticket history, PDF/print export and cancellation. |
| Multilingual support | 5 | Switch between English, Қазақша and Русский. Check film details, the seat map, profile and admin labels. Refresh to check the language preference. |
| Search | 5 | Search the public catalogue by movie, cinema or screening time. Combine the query with date and venue filters. |
| Admin panel | 5 | Demonstrate create, read, update and delete on a new entry. Show customer and administrator permissions. |
| Total available | 40 | The examiner awards the final mark. |

## Short English demonstration

1. **Start with the customer.** “This is Kesh. I can find a film and reserve a seat on this computer.” Click Sign in, then Create account. Use a fresh example email. Save a change to the name in Profile, sign out and sign in again.
2. **Show the three languages.** “I can change the interface language without losing the current page.” Switch to Қазақша, Русский and English. A film’s audio code stays the same because it identifies the language of that screening.
3. **Test the search.** “The same search box accepts a title, a cinema name or a time.” Search for `Interstellar`, clear it, then search for `Saryarka`. Clear it again and type a visible time such as `18:30`. Try `zzzx` to show the empty state. Clear filters.
4. **Make a booking & show Kesh Bonus.** “The highlighted session tells me the hall and price. I can choose up to eight seats.” Choose a future screening, preferably tomorrow. Select two free seats and check the total. Click Next and complete the simulated payment. Read the ticket code, open Print ticket / Save PDF, and check Profile to confirm the 10% Kesh Bonus entry in the ledger.
5. **Show persistence.** “SQLite keeps my booking and cashback ledger after the server stops.” Stop the terminal with Ctrl+C. Run `python run.py` again in the same folder. Reopen My tickets (or test guest lookup by code and email), signing in again if necessary. Compare the code. Browse the same date, hall and time to see the occupied seats. Cancel the booking and check that the seats are free and cashback changes are handled.
6. **Compare permissions.** “A customer cannot manage the catalogue.” As the customer, append `#/admin` to the local site address. Show Access denied. Sign out from Profile. Log in with the administrator credentials from first launch.
7. **Demonstrate CRUD.** “An administrator can create and maintain the schedule.” In Admin → Cinemas create Campus Hall with address Campus 1. Read it in the list, edit the address to Campus 2 and delete the new cinema. Use a fresh record without linked screenings for deletion.
8. **Show roles.** “Flask checks the role on each admin request.” Open Users and show how to grant a role to a disposable account and revoke it. The affected user must sign in again. The original administrator is protected. Use Bookings to inspect reservations.

## Likely questions

**Why SQLite?** It stores related records in a local file and supports transactions. The demo runs on one computer.

**Why do two people never get the same seat?** A unique index covers the screening and seat while the reservation is active. A failed insert rolls back the entire booking.

**What happens on cancellation?** The booking stays in history, its seats are released for new bookings, and cashback earned/used is reconciled in the ledger.

**How are permissions enforced?** The server reads the account role from SQLite. A customer never receives access merely by entering the admin URL.

**Can I delete a movie that already has screenings?** Foreign keys block that deletion. This protects links to existing tickets.

**Which parts changed?** The starting repository provided React, TypeScript and components. The Kesh local edition uses Flask, SQLite (`kesh_session`, `cashback_ledger`, guest lookup), a cinema-only catalogue, PDF ticket export and a single startup command.
## Email and ticket export

Email is optional. Without QC_SMTP_HOST, QC_SMTP_USER and QC_SMTP_PASSWORD, the checkbox stays disabled.
Use a demo mailbox with SMTP over TLS on port 465. Configure variables in the server environment before starting the app. Keep passwords out of the source and slides.
On My tickets, choose Save PDF and select Save as PDF in the browser print dialog. Allow pop-ups for this local site.
If a reward was already spent before the original booking was cancelled, the signed ledger carries the shortfall forward. The available balance cannot fall below zero.
