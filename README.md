# TableTap — restaurant tables & bookings made simple

**STARK VIBE-A-THON 2026 · Topic: Improve restaurant table reservations and seating management**

## The problem

In most small and mid-size restaurants, seating is run from a paper register and the host's memory:

- Guests are put on the wrong table (a group of 2 on a 6-seater), so big groups wait.
- The same table gets promised twice — on the phone and to a walk-in.
- Nobody knows when a table will be free, so waiting guests are told "10 minutes" and leave after 30.
- Late guests and no-shows block tables; dirty tables sit unnoticed.

The people doing this job are hosts, waiters and owners, **often without a college degree and not comfortable with complex software**. Existing booking systems are built for managers at desks, in English, full of jargon.

## The solution

TableTap is a **one-screen, tap-first** seating app designed for non-graduate floor staff:

- **Colours + icons + plain words** for every table: Free (green), Eating (red), Booked soon (amber), Cleaning (blue).
- **Big buttons, almost no typing**: number of people is a big number button, times are tap chips, special requests are tap chips.
- **English / हिंदी** switch in one tap (remembered on the device).
- **A "How it works" card** in three steps on first open.

## Main features

| Area | What staff can do |
| --- | --- |
| **Tables (live floor)** | See every table by area, its state, how long guests have been sitting, and the next booking. Tap a table → *Guests left* / *Table is clean* / *Seat guests here*. |
| **Guests arrived (walk-in)** | Tap number of people → **Smart Seat** shows the best table and why → one tap to seat. If nothing is free: estimated wait time + add to waiting list. |
| **New booking** | 3 steps: people → day & time (only times with a free table are tappable, full ones are crossed out) → name & phone. The best table is assigned automatically. |
| **Bookings** | Today / Tomorrow / Later, search by name or phone, *Arrived*, *Call*, *Cancel*, *Did not come*, *Left*. If a booked guest's table is still busy, the app moves them to the best other table. |
| **Waiting list** | Queue position, minutes waited, **predicted time until a table is ready**, "Table ready now" highlight, *Seat now*. |
| **Needs attention** | Automatic alerts: guests 15+ min late, guests overstaying when the next booking is about to arrive, tables waiting to be cleaned. |
| **Today report** | Guests served, bookings, walk-ins, no-shows, tables in use, average time at table, guests-by-hour chart and a plain-language staffing tip. |

### Standout: Smart Seat + guaranteed no double booking

1. **Smart Seat** ranks tables for a group: enough chairs, clean, not needed by a booking for at least 45 min, then **fewest empty chairs** (keeps big tables for big groups), then the longest free time. The reason is shown in plain words: *"Good size · Free for 55 min"*.
2. **Wait-time prediction** uses the **average meal time learned from today's finished tables** (not a fixed guess), plus 5 min cleaning, and accounts for groups already waiting ahead.
3. **No double booking — enforced by PostgreSQL itself**, using an exclusion constraint:
   ```sql
   CONSTRAINT no_double_booking EXCLUDE USING gist (
     table_id WITH =, tstzrange(start_at, end_at) WITH &&
   ) WHERE (status IN ('booked','seated'))
   ```
   Even if two phones book the same table in the same second, only one succeeds. Tested: 6 parallel requests for the only 8-seat table → exactly 1 booking stored, 5 friendly "no table free" replies.
   Walk-in seating is also serialized with a transaction-level advisory lock.

## Tech stack

- **Next.js 14 (App Router) + React 18 + TypeScript** — UI and API routes in one project
- **Node.js** route handlers (`app/api/*`) with the **`pg`** driver
- **PostgreSQL** (12+) with `btree_gist` for the no-overlap constraint
- **Tailwind CSS**, **lucide-react** icons, Plus Jakarta Sans + Noto Sans Devanagari fonts
- No external services or API keys

## Architecture

```
app/page.tsx              App shell: header, tabs, polling (every 15 s), modals
components/
  FloorView.tsx           Live table map, alerts, table action sheet
  SeatFlow.tsx            Walk-in / waiting-list / moved-booking seating (Smart Seat)
  BookingFlow.tsx         3-step booking wizard with live availability
  Views.tsx               Bookings, Waiting list, Today report
  ui.tsx                  Modal, Toast, PartyPicker, status styles, fetch helper
lib/
  seating.ts              PURE business rules (no DB, no React): table status, Smart Seat,
                          wait estimate, slot availability
  repo.ts                 All SQL + transactions; uses seating.ts
  api.ts                  Input validation + friendly error responses
  i18n.tsx                English / Hindi dictionary
app/api/                  state · suggest · seat · bookings · bookings/slots ·
                          bookings/[id] · tables/[id] · waitlist · waitlist/[id] · reset
db/schema.sql             Tables + exclusion constraint
db/seed.mjs               Demo data relative to "now" (shared by CLI and Reset button)
```

Design decisions:
- **One `bookings` table for every party** (phone booking, walk-in, from waiting list). A table is "eating" when it has a `seated` row, so the same constraint protects walk-ins and bookings.
- **Business rules are pure functions** in `lib/seating.ts`, so they are easy to read and test; the database layer only loads and saves.
- Server returns **friendly, staff-readable errors** ("T3 has only 2 chairs."), never stack traces.
- Polling instead of websockets: simple, reliable on restaurant Wi-Fi, enough for a floor that changes every few minutes.

## Run it locally

Requirements: Node.js 18.18+ and a running PostgreSQL 12+ (user must be allowed to `CREATE EXTENSION btree_gist`, e.g. the `postgres` superuser).

```bash
cd tabletap
npm install
cp .env.example .env.local        # then put your PostgreSQL password in DATABASE_URL
createdb -h localhost -U postgres tabletap   # or: psql -U postgres -c "create database tabletap"
npm run db:setup                  # creates tables + realistic demo data
npm run dev                       # http://localhost:3000
```

Production mode: `npm run build && npm start`.

Useful links for demos: `/#bookings`, `/#waiting`, `/#today`, `/?lang=hi`.

## Demo workflow (3 minutes)

1. **Open the app** → the floor shows 12 tables in 4 areas, colour-coded. Point out the *Needs attention* box: a late guest, a table to clean, and T6 overstaying while Mehta's booking arrives.
2. **Guests arrived → 4** → Smart Seat recommends **T9** (e.g. "Good size · Free for 55 min") over the 8-seater → tap *Seat at T9*. The tile turns red.
3. **Tap T2 → Table is clean** → turns green. **Tap a red table → Guests left** → it goes to *Cleaning*.
4. **Waiting tab** → Deepak shows *Table ready now* → *Seat now*.
5. **New booking** → 2 people → Tomorrow → tap 8:00 PM → name + phone + "Birthday" chip → *Confirm*. Table assigned automatically.
6. **Bookings tab** → Mehta → *Arrived* → T6 is still busy, so the app opens Smart Seat to move them.
7. Switch to **हिंदी** → whole app in Hindi.
8. **Today tab** → guests served, average meal time (learned), busiest hour tip.
9. **Reset demo** (↻ icon) to start again.

## Known limitations

- Party size is chosen from 1–8 (the largest table). Joining tables for bigger groups is not automated; the app says so.
- One restaurant, one fixed floor plan (12 tables from the seed). There is no table editor UI yet.
- No login or roles: anyone on the device can make changes.
- No real SMS/WhatsApp: *Call* uses the phone's dialer (`tel:` link). No messages are sent.
- Opening hours are fixed to 12:00–22:00 booking slots, 90-minute bookings.
- Uses the server's local time zone; all staff devices are assumed to be in the same city.
