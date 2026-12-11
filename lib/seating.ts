// Pure seating logic: no database, no React. Easy to read, easy to test.
import type { Booking, Fit, Slot, Suggestion, TableLive, TableRow } from "./types";

export const BOOKING_MIN = 90; // a booking blocks the table for 90 minutes
export const MIN_WINDOW = 45; // never seat walk-ins if the table is needed again in < 45 min
export const SOON_MIN = 60; // show "Booked soon" when a booking starts within 60 min
export const LATE_MIN = 15; // a guest is "late" 15 min after booking time
export const CLEAN_MIN = 5;
export const OPEN_HOUR = 12;
export const CLOSE_HOUR = 22; // last booking slot

const MIN = 60000;
const minutesBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / MIN);

export function buildLiveTables(rows: TableRow[], bookings: Booking[], now: Date): TableLive[] {
  return rows.map((t) => {
    const mine = bookings.filter((b) => b.tableId === t.id);
    const current = mine.find((b) => b.status === "seated") ?? null;
    const next =
      mine
        .filter((b) => b.status === "booked" && new Date(b.endAt) > now)
        .sort((a, b) => +new Date(a.startAt) - +new Date(b.startAt))[0] ?? null;

    const minsToNext = next ? Math.max(0, Math.floor((+new Date(next.startAt) - +now) / MIN)) : null;
    let status: TableLive["status"] = "free";
    if (current) status = "eating";
    else if (t.needsCleaning) status = "cleaning";
    else if (minsToNext !== null && minsToNext <= SOON_MIN) status = "soon";

    return {
      ...t,
      status,
      current,
      next,
      freeForMin: current ? null : minsToNext,
      minutesSeated: current?.seatedAt ? minutesBetween(new Date(current.seatedAt), now) : null,
      overtime: current ? new Date(current.endAt) < now : false,
    };
  });
}

function fitFor(seats: number, party: number): Fit {
  const spare = seats - party;
  if (spare <= 0) return "perfect";
  if (spare <= 2) return "good";
  return "big";
}

/**
 * Smart Seat: best tables for a group arriving now.
 * Rules: empty and clean, enough seats, not needed by a booking for at least 45 min.
 * Ranking: fewest empty chairs first (keeps big tables for big groups),
 * then tables that are free for longer.
 */
export function suggestTables(tables: TableLive[], party: number): Suggestion[] {
  return tables
    .filter(
      (t) =>
        !t.current &&
        !t.needsCleaning &&
        t.seats >= party &&
        (t.freeForMin === null || t.freeForMin >= MIN_WINDOW)
    )
    .map((t) => ({
      tableId: t.id,
      tableName: t.name,
      seats: t.seats,
      zone: t.zone,
      fit: fitFor(t.seats, party),
      freeForMin: t.freeForMin,
      score: (t.seats - party) * 10 + (t.freeForMin === null ? 0 : t.freeForMin < BOOKING_MIN ? 15 : 5),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((s) => ({ tableId: s.tableId, tableName: s.tableName, seats: s.seats, zone: s.zone, fit: s.fit, freeForMin: s.freeForMin }));
}

/** How long a newly seated walk-in can stay before the table is needed again. */
export function walkinEnd(table: TableLive, now: Date, mealMin: number): Date {
  const wanted = new Date(now.getTime() + Math.max(mealMin, 60) * MIN);
  if (!table.next) return wanted;
  // Never run into the next booking: end exactly when it starts (at least 15 min from now)
  const nextStart = new Date(table.next.startAt);
  return new Date(Math.max(now.getTime() + 15 * MIN, Math.min(wanted.getTime(), nextStart.getTime())));
}

/**
 * Estimated wait for a group. Looks at every table big enough and predicts when it frees up
 * (seated time + average meal time learned from today + 5 min cleaning).
 * Groups already waiting ahead take the earlier tables first.
 */
export function estimateWait(
  tables: TableLive[],
  party: number,
  aheadCount: number,
  mealMin: number,
  now: Date
): number {
  const times: number[] = [];
  for (const t of tables.filter((x) => x.seats >= party)) {
    if (t.current) {
      const seated = new Date(t.current.seatedAt ?? t.current.startAt);
      const eatenFor = minutesBetween(seated, now);
      times.push(Math.max(CLEAN_MIN, mealMin - eatenFor + CLEAN_MIN));
    } else if (t.needsCleaning) {
      times.push(CLEAN_MIN);
    } else if (t.freeForMin === null || t.freeForMin >= MIN_WINDOW) {
      times.push(0);
    } else if (t.next) {
      times.push(Math.max(0, minutesBetween(now, new Date(t.next.endAt))) + CLEAN_MIN);
    }
  }
  if (!times.length) return -1;
  times.sort((a, b) => a - b);
  const m = times[Math.min(aheadCount, times.length - 1)];
  return Math.ceil(m / 5) * 5;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

/** Busy interval of a booking. Guests who stay longer keep blocking the table. */
function busyRange(b: Booking, now: Date): [Date, Date] {
  const start = new Date(b.startAt);
  let end = new Date(b.endAt);
  if (b.status === "seated" && end < now) end = new Date(now.getTime() + 15 * MIN);
  return [start, end];
}

/** Tables that can take a booking of `party` people starting at `start`, best fit first. */
export function freeTablesAt(
  tables: TableRow[],
  bookings: Booking[],
  party: number,
  start: Date,
  now: Date
): TableRow[] {
  const end = new Date(start.getTime() + BOOKING_MIN * MIN);
  return tables
    .filter((t) => t.seats >= party)
    .filter(
      (t) =>
        !bookings.some((b) => {
          if (b.tableId !== t.id || (b.status !== "booked" && b.status !== "seated")) return false;
          const [bs, be] = busyRange(b, now);
          return overlaps(start, end, bs, be);
        })
    )
    .sort((a, b) => a.seats - b.seats);
}

/** Booking time choices for a day: every 30 minutes, marked available or full. */
export function slotsForDay(
  date: string,
  party: number,
  tables: TableRow[],
  bookings: Booking[],
  now: Date
): Slot[] {
  const slots: Slot[] = [];
  for (let h = OPEN_HOUR; h <= CLOSE_HOUR; h++) {
    for (const m of [0, 30]) {
      if (h === CLOSE_HOUR && m === 30) continue;
      const time = `${String(h).padStart(2, "0")}:${m === 0 ? "00" : "30"}`;
      const start = localDate(date, time);
      const past = start.getTime() < now.getTime() + 10 * MIN;
      const free = past ? [] : freeTablesAt(tables, bookings, party, start, now);
      slots.push({ time, past, available: !past && free.length > 0, tablesLeft: free.length });
    }
  }
  return slots;
}

/** "2026-12-11" + "19:30" -> Date in the restaurant's local time */
export function localDate(date: string, time: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(y, mo - 1, d, h, mi, 0, 0);
}

export function todayISO(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
