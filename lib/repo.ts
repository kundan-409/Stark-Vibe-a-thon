// All database reads/writes. Route handlers stay thin; rules live in lib/seating.ts.
import type { PoolClient } from "pg";
import { pool, tx, UserError } from "./db";
import {
  BOOKING_MIN,
  LATE_MIN,
  buildLiveTables,
  estimateWait,
  freeTablesAt,
  localDate,
  slotsForDay,
  suggestTables,
  walkinEnd,
} from "./seating";
import type { Alert, AppState, Booking, TableLive, TableRow, WaitEntry } from "./types";

type Q = Pick<PoolClient, "query">;
const MIN = 60000;

const BOOKING_SQL = `
  SELECT b.id, b.table_id AS "tableId", t.name AS "tableName", b.guest_name AS "guestName",
         b.phone, b.party_size AS "partySize", b.start_at AS "startAt", b.end_at AS "endAt",
         b.source, b.status, b.note, b.seated_at AS "seatedAt", b.left_at AS "leftAt"
  FROM bookings b JOIN dining_tables t ON t.id = b.table_id`;

function startOfToday(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function loadTables(q: Q): Promise<TableRow[]> {
  const { rows } = await q.query(
    `SELECT id, name, seats, zone, needs_cleaning AS "needsCleaning" FROM dining_tables ORDER BY sort_order, id`
  );
  return rows;
}

/** Active bookings that can block a table between `from` and `to` (plus anyone sitting now). */
async function loadActive(q: Q, from: Date, to: Date): Promise<Booking[]> {
  const { rows } = await q.query(
    `${BOOKING_SQL} WHERE b.status IN ('booked','seated') AND (b.status = 'seated' OR (b.end_at > $1 AND b.start_at < $2))`,
    [from, to]
  );
  return rows.map(fixDates);
}

function fixDates(r: Booking & Record<string, unknown>): Booking {
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : (v as string | null));
  return { ...r, startAt: iso(r.startAt)!, endAt: iso(r.endAt)!, seatedAt: iso(r.seatedAt), leftAt: iso(r.leftAt) };
}

/** Average minutes a group stayed today (learned), clamped to a sensible range. */
async function learnedMealMin(q: Q): Promise<number> {
  const { rows } = await q.query(
    `SELECT avg(extract(epoch FROM (left_at - seated_at)) / 60) AS m
     FROM bookings WHERE status = 'done' AND left_at > now() - interval '24 hours' AND seated_at IS NOT NULL`
  );
  const m = Number(rows[0]?.m);
  return Number.isFinite(m) && m > 0 ? Math.min(150, Math.max(30, Math.round(m))) : 75;
}

async function liveTables(q: Q, now: Date) {
  const tables = await loadTables(q);
  const active = await loadActive(q, new Date(now.getTime() - 3 * 3600000), new Date(now.getTime() + 24 * 3600000));
  return { rows: tables, active, live: buildLiveTables(tables, active, now) };
}

export async function getState(): Promise<AppState> {
  const now = new Date();
  const today = startOfToday(now);
  const { live } = await liveTables(pool, now);
  const mealMin = await learnedMealMin(pool);

  const { rows: bookingRows } = await pool.query(
    `${BOOKING_SQL} WHERE (b.start_at >= $1 AND b.start_at < $2) OR b.status = 'seated' ORDER BY b.start_at`,
    [today, new Date(today.getTime() + 8 * 86400000)]
  );
  const bookings: Booking[] = bookingRows.map(fixDates);

  const { rows: waitRows } = await pool.query(
    `SELECT id, guest_name AS "guestName", phone, party_size AS "partySize", created_at AS "createdAt"
     FROM waitlist WHERE status = 'waiting' ORDER BY created_at`
  );
  const waitlist: WaitEntry[] = waitRows.map((w, i) => ({
    ...w,
    createdAt: (w.createdAt as Date).toISOString(),
    waitedMin: Math.max(0, Math.round((now.getTime() - (w.createdAt as Date).getTime()) / MIN)),
    estimateMin: estimateWait(live, w.partySize, i, mealMin, now),
  }));

  const alerts: Alert[] = [];
  for (const b of bookings) {
    const lateBy = Math.round((now.getTime() - new Date(b.startAt).getTime()) / MIN);
    if (b.status === "booked" && lateBy >= LATE_MIN && lateBy < 180)
      alerts.push({ kind: "late", bookingId: b.id, guest: b.guestName, table: b.tableName, minutes: lateBy });
  }
  for (const t of live) {
    if (t.current && t.next) {
      const inMin = Math.round((new Date(t.next.startAt).getTime() - now.getTime()) / MIN);
      if (inMin <= 20)
        alerts.push({ kind: "overstay", tableId: t.id, table: t.name, nextGuest: t.next.guestName, nextInMin: inMin });
    }
    if (t.status === "cleaning") alerts.push({ kind: "cleaning", tableId: t.id, table: t.name });
  }

  const todays = bookings.filter((b) => new Date(b.startAt) >= today && new Date(b.startAt) < new Date(today.getTime() + 86400000));
  const served = todays.filter((b) => b.status === "seated" || b.status === "done");
  const byHourMap = new Map<number, number>();
  for (const b of served) {
    const h = new Date(b.seatedAt ?? b.startAt).getHours();
    byHourMap.set(h, (byHourMap.get(h) ?? 0) + b.partySize);
  }
  const hours = Array.from(byHourMap.keys());
  const minH = Math.min(12, ...hours);
  const maxH = Math.max(now.getHours(), ...hours);
  const byHour = [];
  for (let h = minH; h <= maxH; h++) byHour.push({ hour: h, guests: byHourMap.get(h) ?? 0 });

  const busy = live.filter((t) => t.current);
  return {
    now: now.toISOString(),
    tables: live,
    bookings,
    waitlist,
    alerts,
    stats: {
      guestsServed: served.reduce((s, b) => s + b.partySize, 0),
      partiesServed: served.length,
      tablesBusy: busy.length,
      tablesTotal: live.length,
      seatsBusy: busy.reduce((s, t) => s + (t.current?.partySize ?? 0), 0),
      seatsTotal: live.reduce((s, t) => s + t.seats, 0),
      bookingsToday: todays.filter((b) => b.source === "booking" && b.status !== "cancelled").length,
      noShows: todays.filter((b) => b.status === "no_show").length,
      walkins: todays.filter((b) => b.source !== "booking" && (b.status === "seated" || b.status === "done")).length,
      avgMealMin: mealMin,
      byHour,
    },
  };
}

export async function getSuggestions(party: number) {
  const now = new Date();
  const { live } = await liveTables(pool, now);
  const mealMin = await learnedMealMin(pool);
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM waitlist WHERE status = 'waiting'`);
  return {
    suggestions: suggestTables(live, party),
    waitMin: estimateWait(live, party, rows[0].n, mealMin, now),
    biggestTable: Math.max(...live.map((t) => t.seats)),
  };
}

function friendlyDbError(err: unknown): never {
  const e = err as { code?: string };
  if (e.code === "23P01") throw new UserError("This table is already booked for that time. Please choose another.", 409);
  throw err;
}

/** Seat a group now: walk-in, someone from the waiting list, or a booked guest who arrived. */
export async function seatParty(input: {
  tableId: number;
  party: number;
  name?: string;
  phone?: string;
  bookingId?: number;
  waitlistId?: number;
}) {
  return tx(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(42)"); // one seating at a time: no two hosts grab the same table
    const now = new Date();
    const { live } = await liveTables(c, now);
    const table = live.find((t) => t.id === input.tableId);
    if (!table) throw new UserError("Table not found.", 404);
    if (table.current) throw new UserError(`${table.name} already has guests sitting.`, 409);
    if (table.seats < input.party) throw new UserError(`${table.name} has only ${table.seats} chairs.`);

    if (input.bookingId) {
      // Booked guest arrived. Their own booking must not count against the table.
      // Same table as booked: keep their slot (at least 30 more min). Moved table: fit before that table's next booking.
      const own = table.next?.id === input.bookingId;
      if (!own && table.freeForMin !== null && table.freeForMin < 15)
        throw new UserError(`${table.name} is booked in ${table.freeForMin} min. Please choose another table.`, 409);
      const end = own ? new Date(now.getTime() + 30 * MIN) : walkinEnd(table, now, BOOKING_MIN);
      try {
        const r = await c.query(
          `UPDATE bookings SET table_id = $2, status = 'seated', seated_at = $3,
                  start_at = LEAST(start_at, $3), end_at = CASE WHEN $5 THEN GREATEST(end_at, $4) ELSE $4 END
           WHERE id = $1 AND status = 'booked' RETURNING id`,
          [input.bookingId, input.tableId, now, end, own]
        );
        if (!r.rowCount) throw new UserError("This booking was already handled.", 409);
      } catch (err) {
        friendlyDbError(err);
      }
    } else {
      if (table.freeForMin !== null && table.freeForMin < 15)
        throw new UserError(`${table.name} is booked in ${table.freeForMin} min. Please choose another table.`, 409);
      try {
        await c.query(
          `INSERT INTO bookings (table_id, guest_name, phone, party_size, start_at, end_at, source, status, seated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'seated',$5)`,
          [input.tableId, input.name?.trim() || "Walk-in", input.phone?.trim() || null, input.party, now,
           walkinEnd(table, now, await learnedMealMin(c)), input.waitlistId ? "waitlist" : "walkin"]
        );
      } catch (err) {
        friendlyDbError(err);
      }
      if (input.waitlistId)
        await c.query(`UPDATE waitlist SET status = 'seated', done_at = now() WHERE id = $1`, [input.waitlistId]);
    }
    await c.query(`UPDATE dining_tables SET needs_cleaning = FALSE WHERE id = $1`, [input.tableId]);
    return { table: table.name };
  });
}

export async function getSlots(date: string, party: number) {
  const now = new Date();
  const from = localDate(date, "00:00");
  const to = new Date(from.getTime() + 86400000 + 6 * 3600000);
  const tables = await loadTables(pool);
  const active = await loadActive(pool, from, to);
  return { slots: slotsForDay(date, party, tables, active, now), biggestTable: Math.max(...tables.map((t) => t.seats)) };
}

export async function createBooking(input: {
  name: string;
  phone: string;
  party: number;
  date: string;
  time: string;
  note?: string;
}) {
  const start = localDate(input.date, input.time);
  if (start.getTime() < Date.now() - 5 * MIN) throw new UserError("This time has already passed. Pick a later time.");
  const end = new Date(start.getTime() + BOOKING_MIN * MIN);
  return tx(async (c) => {
    const now = new Date();
    const tables = await loadTables(c);
    const active = await loadActive(c, new Date(start.getTime() - 6 * 3600000), new Date(end.getTime() + 6 * 3600000));
    const candidates = freeTablesAt(tables, active, input.party, start, now);
    if (!candidates.length) throw new UserError("Sorry, no table is free for this many people at that time.", 409);
    const table = candidates[0]; // smallest table that fits
    try {
      const { rows } = await c.query(
        `INSERT INTO bookings (table_id, guest_name, phone, party_size, start_at, end_at, source, status, note)
         VALUES ($1,$2,$3,$4,$5,$6,'booking','booked',$7) RETURNING id`,
        [table.id, input.name.trim(), input.phone.trim(), input.party, start, end, input.note?.trim() || null]
      );
      return { id: rows[0].id as number, table: table.name, seats: table.seats };
    } catch (err) {
      friendlyDbError(err);
    }
  });
}

export async function updateBooking(id: number, action: "leave" | "cancel" | "no_show") {
  return tx(async (c) => {
    const { rows } = await c.query(`SELECT table_id, status FROM bookings WHERE id = $1 FOR UPDATE`, [id]);
    if (!rows.length) throw new UserError("Booking not found.", 404);
    const { status, table_id } = rows[0];
    if (action === "leave") {
      if (status !== "seated") throw new UserError("These guests are not sitting now.", 409);
      await c.query(
        `UPDATE bookings SET status = 'done', left_at = now(), end_at = GREATEST(now(), start_at + interval '1 minute') WHERE id = $1`,
        [id]
      );
      await c.query(`UPDATE dining_tables SET needs_cleaning = TRUE WHERE id = $1`, [table_id]);
    } else {
      if (status !== "booked") throw new UserError("Only upcoming bookings can be changed.", 409);
      await c.query(`UPDATE bookings SET status = $2 WHERE id = $1`, [id, action === "cancel" ? "cancelled" : "no_show"]);
    }
    return { ok: true };
  });
}

export async function setCleaning(tableId: number, needsCleaning: boolean) {
  const r = await pool.query(`UPDATE dining_tables SET needs_cleaning = $2 WHERE id = $1`, [tableId, needsCleaning]);
  if (!r.rowCount) throw new UserError("Table not found.", 404);
  return { ok: true };
}

export async function addToWaitlist(input: { name: string; phone?: string; party: number }) {
  const { rows } = await pool.query(
    `INSERT INTO waitlist (guest_name, phone, party_size) VALUES ($1,$2,$3) RETURNING id`,
    [input.name.trim(), input.phone?.trim() || null, input.party]
  );
  return { id: rows[0].id as number };
}

export async function removeFromWaitlist(id: number) {
  await pool.query(`UPDATE waitlist SET status = 'left', done_at = now() WHERE id = $1 AND status = 'waiting'`, [id]);
  return { ok: true };
}

export type { TableLive };
