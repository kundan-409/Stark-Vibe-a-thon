"use client";
import { useCallback, useEffect, useState } from "react";
import { BarChart3, CalendarDays, Hourglass, LayoutGrid, Loader2, RotateCcw, UtensilsCrossed, WifiOff } from "lucide-react";
import { useT, type TKey } from "@/lib/i18n";
import type { AppState, Booking, TableLive } from "@/lib/types";
import { FloorView, TableSheet } from "@/components/FloorView";
import { SeatFlow, type SeatInit } from "@/components/SeatFlow";
import { BookingFlow } from "@/components/BookingFlow";
import { BookingsView, TodayView, WaitingView } from "@/components/Views";
import { Modal, Toast, api, type ToastMsg } from "@/components/ui";

type Tab = "floor" | "bookings" | "waiting" | "today";
const TABS: { id: Tab; label: TKey; icon: typeof LayoutGrid }[] = [
  { id: "floor", label: "tabFloor", icon: LayoutGrid },
  { id: "bookings", label: "tabBookings", icon: CalendarDays },
  { id: "waiting", label: "tabWaiting", icon: Hourglass },
  { id: "today", label: "tabToday", icon: BarChart3 },
];

export default function Home() {
  const { t, lang, setLang } = useT();
  const [data, setData] = useState<AppState | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [tab, setTab] = useState<Tab>("floor");
  const [toast, setToast] = useState<ToastMsg>(null);
  const [seat, setSeat] = useState<SeatInit | null>(null);
  const [booking, setBooking] = useState(false);
  const [tableId, setTableId] = useState<number | null>(null);
  const [clock, setClock] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<AppState>("/api/state"));
      setLoadErr("");
    } catch (e) {
      setLoadErr((e as Error).message);
    }
  }, []);

  // Deep links for demos: /#bookings, /#waiting, /#today, ?lang=hi
  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    if (TABS.some((x) => x.id === h)) setTab(h);
    const l = new URLSearchParams(window.location.search).get("lang");
    if (l === "hi" || l === "en") setLang(l);
  }, [setLang]);
  const go = (id: Tab) => {
    setTab(id);
    history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${id}`);
  };

  useEffect(() => {
    load();
    const poll = setInterval(load, 15000); // keeps every staff phone in sync
    const tick = () => setClock(new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }));
    tick();
    const c = setInterval(tick, 10000);
    return () => { clearInterval(poll); clearInterval(c); };
  }, [load]);

  const ok = useCallback((text: string) => { if (text) setToast({ text, kind: "ok" }); load(); }, [load]);
  const fail = useCallback((text: string) => setToast({ text, kind: "error" }), []);
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); ok(msg); } catch (e) { fail((e as Error).message); load(); }
  };

  const table: TableLive | null = data?.tables.find((x) => x.id === tableId) ?? null;

  const arrived = async (b: Booking) => {
    try {
      await api("/api/seat", "POST", { tableId: b.tableId, party: b.partySize, bookingId: b.id });
      ok(t("seated", { table: b.tableName }));
    } catch {
      fail(t("arrivedOther"));
      setSeat({ party: b.partySize, bookingId: b.id, name: b.guestName });
    }
  };

  const bookingAction = (b: Booking, action: "leave" | "cancel" | "no_show") => {
    if (action === "cancel" && !confirm(t("confirmCancel", { guest: b.guestName }))) return;
    run(() => api(`/api/bookings/${b.id}`, "PATCH", { action }), t("saved"));
  };

  const reset = () => {
    if (!confirm(t("resetConfirm"))) return;
    run(() => api("/api/reset", "POST"), t("resetDone"));
  };

  const counts: Partial<Record<Tab, number>> = {
    waiting: data?.waitlist.length,
    bookings: data?.bookings.filter((b) => b.status === "booked" && new Date(b.startAt).toDateString() === new Date().toDateString()).length,
  };

  return (
    <div className="min-h-screen pb-28 sm:pb-10">
      <header className="sticky top-0 z-30 border-b border-line bg-cream/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white shadow-sm"><UtensilsCrossed size={22} /></div>
          <div className="min-w-0">
            <div className="text-lg font-extrabold leading-tight">TableTap</div>
            <div className="truncate text-xs font-medium text-muted">{t("appTagline")}</div>
          </div>
          <nav className="ml-6 hidden gap-1 sm:flex">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => go(id)} className={`relative inline-flex h-10 items-center gap-2 rounded-xl px-3.5 font-semibold transition ${tab === id ? "bg-ink text-white" : "text-muted hover:bg-white"}`}>
                <Icon size={18} /> {t(label)}
                {!!counts[id] && <span className={`rounded-full px-1.5 text-xs font-bold ${tab === id ? "bg-white text-ink" : "bg-brand text-white"}`}>{counts[id]}</span>}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden font-bold tabular-nums md:block">{clock}</span>
            <div className="flex rounded-xl border border-line bg-white p-1 text-sm font-bold" role="group" aria-label="Language">
              <button onClick={() => setLang("en")} className={`h-8 rounded-lg px-2.5 ${lang === "en" ? "bg-ink text-white" : "text-muted"}`}>EN</button>
              <button onClick={() => setLang("hi")} className={`h-8 rounded-lg px-2.5 ${lang === "hi" ? "bg-ink text-white" : "text-muted"}`}>हिंदी</button>
            </div>
            <button onClick={reset} title={t("resetDemo")} aria-label={t("resetDemo")} className="btn btn-ghost h-10 w-10 p-0"><RotateCcw size={18} /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {!data && !loadErr && <div className="flex items-center justify-center gap-2 py-32 text-muted"><Loader2 className="animate-spin" /> TableTap…</div>}
        {loadErr && (
          <div className="card mx-auto mt-10 max-w-md p-8 text-center">
            <WifiOff className="mx-auto mb-3 text-rose-600" size={36} />
            <div className="text-lg font-bold">{t("loadError")}</div>
            <p className="mt-1 text-muted">{loadErr}</p>
            <button className="btn btn-md btn-dark mt-5" onClick={load}>{t("retry")}</button>
          </div>
        )}
        {data && tab === "floor" && (
          <FloorView
            data={data}
            onWalkIn={() => setSeat({})}
            onBook={() => setBooking(true)}
            onTable={(x) => setTableId(x.id)}
            onAction={(kind, id) =>
              kind === "clean"
                ? run(() => api(`/api/tables/${id}`, "PATCH", { needsCleaning: false }), t("saved"))
                : run(() => api(`/api/bookings/${id}`, "PATCH", { action: "no_show" }), t("saved"))
            }
          />
        )}
        {data && tab === "bookings" && (
          <BookingsView data={data} onNew={() => setBooking(true)} onArrived={arrived} onBookingAction={bookingAction} />
        )}
        {data && tab === "waiting" && (
          <WaitingView
            data={data}
            onAdd={() => setSeat({})}
            onSeat={(id) => {
              const w = data.waitlist.find((x) => x.id === id)!;
              setSeat({ party: w.partySize, waitlistId: w.id, name: w.guestName, phone: w.phone ?? "" });
            }}
            onRemove={(id) => run(() => api(`/api/waitlist/${id}`, "DELETE"), t("saved"))}
          />
        )}
        {data && tab === "today" && <TodayView data={data} />}
      </main>

      {/* Mobile bottom navigation: big, thumb-friendly */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => go(id)} className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-bold ${tab === id ? "text-brand" : "text-muted"}`}>
            <Icon size={22} /> {t(label)}
            {!!counts[id] && <span className="absolute right-[22%] top-2 rounded-full bg-brand px-1.5 text-[10px] text-white">{counts[id]}</span>}
          </button>
        ))}
      </nav>

      <Modal open={!!table} onClose={() => setTableId(null)} title={table ? `${t("table")} ${table.name}` : ""}>
        <TableSheet
          table={table}
          onLeave={(id) => { setTableId(null); run(() => api(`/api/bookings/${id}`, "PATCH", { action: "leave" }), `${table?.name} · ${t("cleaning")}`); }}
          onClean={(id, needs) => { setTableId(null); run(() => api(`/api/tables/${id}`, "PATCH", { needsCleaning: needs }), t("saved")); }}
          onSeat={(x) => { setTableId(null); setSeat({ tableId: x.id, tableName: x.name, tableSeats: x.seats }); }}
        />
      </Modal>

      <SeatFlow init={seat} onClose={() => setSeat(null)} onDone={(m) => { setSeat(null); ok(m); }} onError={fail} />
      <BookingFlow open={booking} onClose={() => { setBooking(false); load(); }} onDone={ok} onError={fail} />
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
