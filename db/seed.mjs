// Demo data generator. All times are relative to "now" so the demo always looks live.
// Used by `npm run db:setup` and by the in-app "Reset demo" button.
import { readFileSync } from "node:fs";
import path from "node:path";

const TABLES = [
  ["T1", 2, "Window"], ["T2", 2, "Window"], ["T3", 2, "Window"],
  ["T4", 4, "Inside"], ["T5", 4, "Inside"], ["T6", 4, "Inside"], ["T7", 4, "Inside"],
  ["T8", 6, "Family"], ["T9", 6, "Family"], ["T10", 8, "Family"],
  ["T11", 2, "Outside"], ["T12", 4, "Outside"],
];

export async function applySchema(client) {
  const sql = readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
  await client.query(sql);
}

export async function seed(client) {
  const base = new Date();
  base.setSeconds(0, 0);
  base.setMinutes(Math.floor(base.getMinutes() / 5) * 5);
  const at = (min) => new Date(base.getTime() + min * 60000);

  await client.query("TRUNCATE waitlist, bookings, dining_tables RESTART IDENTITY CASCADE");
  for (let i = 0; i < TABLES.length; i++) {
    const [name, seats, zone] = TABLES[i];
    await client.query(
      "INSERT INTO dining_tables (name, seats, zone, sort_order) VALUES ($1,$2,$3,$4)",
      [name, seats, zone, i]
    );
  }
  const id = (name) => TABLES.findIndex((t) => t[0] === name) + 1;

  // [table, guest, phone, party, startMin, endMin, source, status]
  const rows = [
    // Finished earlier today (feeds the "Today" report and the learned meal time)
    ["T4", "Verma", "9811000001", 4, -300, -235, "walkin", "done"],
    ["T1", "Neha", "9811000002", 2, -290, -240, "booking", "done"],
    ["T8", "Iyer family", "9811000003", 5, -270, -180, "booking", "done"],
    ["T5", "Kapoor", "9811000004", 3, -210, -140, "walkin", "done"],
    ["T2", "Sunil", "9811000005", 2, -180, -135, "walkin", "done"],
    ["T10", "Office party", "9811000006", 7, -160, -70, "booking", "done"],
    ["T6", "Fernandes", "9811000007", 4, -150, -105, "walkin", "done"],
    ["T11", "Aman", "9811000008", 2, -120, -75, "walkin", "done"],
    ["T2", "Pooja", "9811000009", 2, -70, -5, "walkin", "done"],
    ["T7", "Rahul", "9811000010", 2, -130, -40, "booking", "no_show"],
    ["T7", "Meera", "9811000011", 2, 120, 210, "booking", "cancelled"],
    // Eating right now
    ["T1", "Walk-in", null, 2, -50, 40, "walkin", "seated"],
    ["T4", "Sharma family", "9811000012", 4, -30, 60, "booking", "seated"],
    ["T8", "Walk-in", null, 6, -75, 15, "walkin", "seated"],
    ["T12", "Walk-in", null, 3, -10, 80, "walkin", "seated"],
    ["T6", "Walk-in", null, 4, -100, -10, "walkin", "seated"], // staying long!
    // Coming later
    ["T6", "Mehta", "9811000013", 4, 10, 100, "booking", "booked"],
    ["T7", "Joseph", "9811000014", 3, -20, 70, "booking", "booked"], // late
    ["T5", "Priya", "9811000015", 4, 40, 130, "booking", "booked"],
    ["T9", "Khan family", "9811000016", 6, 60, 150, "booking", "booked"],
    ["T3", "Anita", "9811000017", 2, 90, 180, "booking", "booked"],
    ["T10", "Rao birthday", "9811000018", 8, 120, 210, "booking", "booked"],
    ["T4", "Gupta", "9811000019", 4, 150, 240, "booking", "booked"],
    ["T11", "Ravi", "9811000020", 2, 180, 270, "booking", "booked"],
  ];
  for (const [t, guest, phone, party, s, e, source, status] of rows) {
    const seated = status === "seated" || status === "done";
    await client.query(
      `INSERT INTO bookings (table_id, guest_name, phone, party_size, start_at, end_at, source, status, seated_at, left_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id(t), guest, phone, party, at(s), at(e), source, status,
       seated ? at(s) : null, status === "done" ? at(e) : null, at(Math.min(s, 0) - 60)]
    );
  }
  await client.query("UPDATE dining_tables SET needs_cleaning = TRUE WHERE name = 'T2'");
  await client.query(
    "INSERT INTO waitlist (guest_name, phone, party_size, created_at) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8)",
    ["Deepak", "9811000021", 4, at(-12), "Sara", "9811000022", 2, at(-4)]
  );
}
