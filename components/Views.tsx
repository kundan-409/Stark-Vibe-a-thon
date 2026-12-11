"use client";
import { useMemo, useState } from "react";
import { BarChart3, CalendarDays, CalendarPlus, Clock, Hourglass, Phone, Search, TrendingUp, UserRoundPlus, Users, X } from "lucide-react";
import { useT, type TKey } from "@/lib/i18n";
import type { AppState, Booking } from "@/lib/types";
import { Empty, fmtTime } from "./ui";

const dayStart = (offset: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.getTime();
};

function bookingState(b: Booking, now: number): { key: TKey; cls: string } {
  if (b.status === "seated") return { key: "stSitting", cls: "bg-rose-100 text-rose-800" };
  if (b.status === "done") return { key: "stDone", cls: "bg-stone-100 text-muted" };
  if (b.status === "cancelled") return { key: "stCancelled", cls: "bg-stone-100 text-muted" };
  if (b.status === "no_show") return { key: "stNoShow", cls: "bg-stone-100 text-muted" };
  if (now - new Date(b.startAt).getTime() > 15 * 60000) return { key: "stLate", cls: "bg-amber-100 text-amber-800" };
  return { key: "stComing", cls: "bg-emerald-100 text-emerald-800" };
}

export function BookingsView({ data, onNew, onArrived, onBookingAction }: {
  data: AppState;
  onNew: () => void;
  onArrived: (b: Booking) => void;
  onBookingAction: (b: Booking, action: "leave" | "cancel" | "no_show") => void;
}) {
  const { t } = useT();
  const [day, setDay] = useState<0 | 1 | 2>(0);
  const [q, setQ] = useState("");
  const now = new Date(data.now).getTime();

  const list = useMemo(() => {
    const from = day === 2 ? dayStart(2) : dayStart(day);
    const to = day === 2 ? Infinity : dayStart(day + 1);
    const query = q.trim().toLowerCase();
    return data.bookings
      .filter((b) => b.source === "booking" || b.status === "seated")
      .filter((b) => {
        const s = new Date(b.startAt).getTime();
        return (s >= from && s < to) || (day === 0 && b.status === "seated");
      })
      .filter((b) => !query || b.guestName.toLowerCase().includes(query) || (b.phone ?? "").includes(query))
      .sort((a, b) => {
        const rank = (x: Booking) => (x.status === "booked" || x.status === "seated" ? 0 : 1);
        return rank(a) - rank(b) || +new Date(a.startAt) - +new Date(b.startAt);
      });
  }, [data.bookings, day, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-line bg-white p-1">
          {([[0, "today"], [1, "tomorrow"], [2, "later"]] as const).map(([d, k]) => (
            <button key={d} onClick={() => setDay(d)} className={`h-10 rounded-lg px-4 font-bold ${day === d ? "bg-ink text-white" : "text-muted"}`}>{t(k)}</button>
          ))}
        </div>
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchBookings")} className="h-12 w-full rounded-xl border border-line bg-white pl-10 pr-3 outline-none focus:border-brand" />
        </div>
        <button onClick={onNew} className="btn btn-md btn-primary"><CalendarPlus size={18} /> {t("newBooking")}</button>
      </div>

      {list.length === 0 ? (
        <Empty icon={CalendarDays} title={t("noBookings")} sub={t("noBookingsSub")} />
      ) : (
        <ul className="space-y-3">
          {list.map((b) => {
            const st = bookingState(b, now);
            const active = b.status === "booked" || b.status === "seated";
            return (
              <li key={b.id} className={`card flex flex-wrap items-center gap-4 p-4 ${active ? "" : "opacity-60"}`}>
                <div className="w-20 shrink-0 text-center">
                  <div className="text-xl font-extrabold leading-tight">{fmtTime(b.startAt).replace(/\s?(am|pm)/i, "")}</div>
                  <div className="text-xs font-bold uppercase text-muted">{fmtTime(b.startAt).match(/am|pm/i)?.[0]}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-bold">{b.guestName}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>{t(st.key)}</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
                    <span className="inline-flex items-center gap-1"><Users size={14} /> {b.partySize}</span>
                    <span className="font-semibold text-ink">{t("table")} {b.tableName}</span>
                    {b.phone && <span>{b.phone}</span>}
                    {b.note && <span className="rounded bg-brand-soft px-1.5 font-semibold text-brand-dark">{b.note}</span>}
                  </div>
                </div>
                {active && (
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    {b.phone && (
                      <a href={`tel:${b.phone}`} className="btn btn-md btn-ghost" aria-label={t("call")}><Phone size={18} /></a>
                    )}
                    {b.status === "booked" && (
                      <>
                        <button className="btn btn-md btn-ghost" onClick={() => onBookingAction(b, st.key === "stLate" ? "no_show" : "cancel")}>
                          {st.key === "stLate" ? t("noShow") : t("cancel")}
                        </button>
                        <button className="btn btn-md btn-green flex-1 sm:flex-none" onClick={() => onArrived(b)}>{t("arrived")}</button>
                      </>
                    )}
                    {b.status === "seated" && (
                      <button className="btn btn-md btn-primary flex-1 sm:flex-none" onClick={() => onBookingAction(b, "leave")}>{t("left")}</button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function WaitingView({ data, onAdd, onSeat, onRemove }: {
  data: AppState;
  onAdd: () => void;
  onSeat: (id: number) => void;
  onRemove: (id: number) => void;
}) {
  const { t } = useT();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t("waitingTitle")}</h2>
        <button onClick={onAdd} className="btn btn-md btn-primary"><UserRoundPlus size={18} /> {t("addToWaiting")}</button>
      </div>
      {data.waitlist.length === 0 ? (
        <Empty icon={Hourglass} title={t("noWaiting")} sub={t("noWaitingSub")} />
      ) : (
        <ul className="space-y-3">
          {data.waitlist.map((w, i) => {
            const ready = w.estimateMin === 0;
            return (
              <li key={w.id} className={`card flex flex-wrap items-center gap-4 p-4 ${ready ? "border-emerald-400 ring-4 ring-emerald-100" : ""}`}>
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-xl font-extrabold text-white">{i + 1}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-bold">{w.guestName}</div>
                  <div className="flex flex-wrap gap-x-3 text-sm text-muted">
                    <span className="inline-flex items-center gap-1"><Users size={14} /> {w.partySize}</span>
                    <span className="inline-flex items-center gap-1"><Clock size={14} /> {t("waited", { m: w.waitedMin })}</span>
                    {w.phone && <a href={`tel:${w.phone}`} className="font-semibold text-brand">{w.phone}</a>}
                  </div>
                </div>
                <div className={`rounded-xl px-3 py-2 text-sm font-bold ${ready ? "bg-emerald-600 text-white" : "bg-amber-50 text-amber-800"}`}>
                  {ready ? t("readyNow") : w.estimateMin < 0 ? "—" : t("tableIn", { m: w.estimateMin })}
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <button className="btn btn-md btn-ghost" onClick={() => onRemove(w.id)} aria-label={t("removeWaiting")}><X size={18} /></button>
                  <button className={`btn btn-md flex-1 sm:flex-none ${ready ? "btn-green" : "btn-dark"}`} onClick={() => onSeat(w.id)}>{t("seatNow")}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function TodayView({ data }: { data: AppState }) {
  const { t } = useT();
  const s = data.stats;
  const max = Math.max(1, ...s.byHour.map((h) => h.guests));
  const busiest = s.byHour.reduce((a, b) => (b.guests > a.guests ? b : a), { hour: -1, guests: 0 });
  const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
  const pct = Math.round((s.tablesBusy / Math.max(1, s.tablesTotal)) * 100);

  const tiles: { label: TKey; value: string | number; sub?: string }[] = [
    { label: "guestsServed", value: s.guestsServed, sub: t("groups", { n: s.partiesServed }) },
    { label: "bookingsToday", value: s.bookingsToday },
    { label: "walkins", value: s.walkins },
    { label: "noShows", value: s.noShows },
  ];

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold">{t("todayTitle")}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="card p-4">
            <div className="text-sm font-semibold text-muted">{t(x.label)}</div>
            <div className="mt-1 text-4xl font-extrabold tracking-tight">{x.value}</div>
            {x.sub && <div className="text-sm text-muted">{x.sub}</div>}
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="card p-5">
          <div className="text-sm font-semibold text-muted">{t("tablesBusy")}</div>
          <div className="mt-1 text-3xl font-extrabold">{s.tablesBusy} <span className="text-lg text-muted">/ {s.tablesTotal}</span></div>
          <div className="mt-3 h-4 overflow-hidden rounded-full bg-stone-100">
            <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 text-sm text-muted">{pct}% · {t("people", { n: s.seatsBusy })} / {t("chairs", { n: s.seatsTotal })}</div>
        </div>
        <div className="card p-5">
          <div className="text-sm font-semibold text-muted">{t("avgTime")}</div>
          <div className="mt-1 text-3xl font-extrabold">{t("minutes", { m: s.avgMealMin })}</div>
          <div className="mt-2 text-sm text-muted">{t("avgTimeSub")}</div>
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center gap-2 font-bold"><BarChart3 size={18} className="text-brand" /> {t("busyHours")}</div>
        <div className="flex h-48 items-end gap-2">
          {s.byHour.map((h) => (
            <div key={h.hour} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-xs font-bold">{h.guests || ""}</span>
              <div className={`w-full rounded-t-lg ${h.hour === busiest.hour ? "bg-brand" : "bg-brand/30"}`} style={{ height: `${(h.guests / max) * 100}%`, minHeight: h.guests ? 6 : 2 }} />
              <span className="whitespace-nowrap text-[11px] font-semibold text-muted">{hourLabel(h.hour)}</span>
            </div>
          ))}
        </div>
        {busiest.hour >= 0 && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-brand-soft p-3 text-sm font-semibold text-brand-dark">
            <TrendingUp size={18} className="shrink-0" /> {t("busiest", { time: hourLabel(busiest.hour) })}
          </div>
        )}
      </div>
    </div>
  );
}
