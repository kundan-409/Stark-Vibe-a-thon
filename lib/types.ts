export type BookingStatus = "booked" | "seated" | "done" | "cancelled" | "no_show";
export type BookingSource = "booking" | "walkin" | "waitlist";

export interface Booking {
  id: number;
  tableId: number;
  tableName: string;
  guestName: string;
  phone: string | null;
  partySize: number;
  startAt: string;
  endAt: string;
  source: BookingSource;
  status: BookingStatus;
  note: string | null;
  seatedAt: string | null;
  leftAt: string | null;
}

export interface TableRow {
  id: number;
  name: string;
  seats: number;
  zone: string;
  needsCleaning: boolean;
}

/** free = empty, eating = guests sitting, soon = empty but a booking starts within 60 min, cleaning = needs wiping */
export type TableStatus = "free" | "eating" | "soon" | "cleaning";

export interface TableLive extends TableRow {
  status: TableStatus;
  current: Booking | null;
  next: Booking | null;
  /** Minutes until the next booking needs this table (null = free for the rest of the day) */
  freeForMin: number | null;
  minutesSeated: number | null;
  /** Guests have stayed longer than planned */
  overtime: boolean;
}

export interface WaitEntry {
  id: number;
  guestName: string;
  phone: string | null;
  partySize: number;
  createdAt: string;
  waitedMin: number;
  /** Estimated minutes until a table is ready; -1 = no table big enough */
  estimateMin: number;
}

export type Fit = "perfect" | "good" | "big";

export interface Suggestion {
  tableId: number;
  tableName: string;
  seats: number;
  zone: string;
  fit: Fit;
  freeForMin: number | null;
}

export type Alert =
  | { kind: "late"; bookingId: number; guest: string; table: string; minutes: number }
  | { kind: "overstay"; tableId: number; table: string; nextGuest: string; nextInMin: number }
  | { kind: "cleaning"; tableId: number; table: string };

export interface Stats {
  guestsServed: number;
  partiesServed: number;
  tablesBusy: number;
  tablesTotal: number;
  seatsBusy: number;
  seatsTotal: number;
  bookingsToday: number;
  noShows: number;
  walkins: number;
  avgMealMin: number;
  byHour: { hour: number; guests: number }[];
}

export interface AppState {
  now: string;
  tables: TableLive[];
  bookings: Booking[];
  waitlist: WaitEntry[];
  alerts: Alert[];
  stats: Stats;
}

export interface Slot {
  time: string; // "HH:MM"
  available: boolean;
  past: boolean;
  tablesLeft: number;
}
