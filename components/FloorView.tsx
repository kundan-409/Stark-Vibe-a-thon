"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, Armchair, BrushCleaning, CalendarPlus, Clock, Lightbulb, Phone, UserRoundPlus, X } from "lucide-react";
import { useT, zoneKey } from "@/lib/i18n";
import type { Alert, AppState, TableLive, TableStatus } from "@/lib/types";
import { STATUS_STYLE, StatusPill, fmtTime } from "./ui";

export function FloorView({ data, onWalkIn, onBook, onTable, onAction }: {
  data: AppState;
  onWalkIn: () => void;
  onBook: () => void;
  onTable: (t: TableLive) => void;
  onAction: (kind: "noShow" | "clean", id: number) => void;
}) {
  const { t } = useT();
  const zones = Array.from(new Set(data.tables.map((x) => x.zone)));
  const counts = (s: TableStatus) => data.tables.filter((x) => x.status === s).length;

  return (
    <div className="space-y-6">
      <HowItWorks />

      <div className="grid gap-3 sm:grid-cols-2">
        <button onClick={onWalkIn} className="group flex items-center gap-4 rounded-2xl bg-brand p-5 text-left text-white shadow-lift transition hover:bg-brand-dark active:scale-[.99]">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-white/15"><UserRoundPlus size={30} /></span>
          <span>
            <span className="block text-xl font-bold">{t("guestsArrived")}</span>
            <span className="block text-white/85">{t("guestsArrivedSub")}</span>
          </span>
        </button>
        <button onClick={onBook} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-card transition hover:border-ink/30 active:scale-[.99]">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-ink text-white"><CalendarPlus size={28} /></span>
          <span>
            <span className="block text-xl font-bold">{t("newBooking")}</span>
            <span className="block text-muted">{t("newBookingSub")}</span>
          </span>
        </button>
      </div>

      {data.alerts.length > 0 && <Alerts alerts={data.alerts} onAction={onAction} />}

      <div className="flex flex-wrap gap-2" aria-label="Legend">
        {(["free", "eating", "soon", "cleaning"] as TableStatus[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-semibold">
            <span className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLE[s].dot}`} />
            {t(STATUS_STYLE[s].label)}
            <span className="text-muted">{counts(s)}</span>
          </span>
        ))}
      </div>

      {zones.map((zone) => (
        <section key={zone}>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">{t(zoneKey(zone))}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {data.tables.filter((x) => x.zone === zone).map((table) => (
              <TableTile key={table.id} table={table} onClick={() => onTable(table)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function TableTile({ table, onClick }: { table: TableLive; onClick: () => void }) {
  const { t } = useT();
  const s = STATUS_STYLE[table.status];
  let line: React.ReactNode = t("freeAllDay");
  if (table.status === "eating" && table.current)
    line = (
      <>
        {t("sittingFor", { n: table.current.partySize, m: table.minutesSeated ?? 0 })}
        {table.overtime && <span className="ml-1 font-bold text-rose-700">· {t("overtime")}</span>}
      </>
    );
  else if (table.status === "cleaning") line = t("tapWhenClean");
  else if (table.status === "soon" && table.next) line = t("nextAt", { guest: table.next.guestName, time: fmtTime(table.next.startAt) });
  else if (table.next) line = t("freeUntil", { time: fmtTime(table.next.startAt) });

  return (
    <button onClick={onClick} className={`relative flex min-h-[132px] flex-col rounded-2xl border-2 p-4 text-left transition active:scale-[.98] ${s.tile}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-3xl font-extrabold tracking-tight">{table.name}</span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-sm font-bold text-muted">
          <Armchair size={15} /> {table.seats}
        </span>
      </div>
      <div className="mt-auto pt-3">
        <StatusPill status={table.status} />
        <div className="mt-2 text-sm font-medium leading-snug text-ink/80">{line}</div>
      </div>
      {table.overtime && <span className="absolute right-3 top-12 h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulseDot" />}
    </button>
  );
}

function Alerts({ alerts, onAction }: { alerts: Alert[]; onAction: (kind: "noShow" | "clean", id: number) => void }) {
  const { t } = useT();
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line bg-amber-50 px-4 py-3 font-bold text-amber-900">
        <AlertTriangle size={18} /> {t("needsAttention")} <span className="ml-auto rounded-full bg-amber-500 px-2 text-sm text-white">{alerts.length}</span>
      </div>
      <ul className="divide-y divide-line">
        {alerts.map((a, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 px-4 py-3">
            {a.kind === "late" && (
              <>
                <Clock size={20} className="shrink-0 text-amber-600" />
                <span className="flex-1 font-medium">{t("lateAlert", { guest: a.guest, m: a.minutes, table: a.table })}</span>
                <button className="btn btn-sm btn-ghost text-rose-700" onClick={() => onAction("noShow", a.bookingId)}>{t("noShow")}</button>
              </>
            )}
            {a.kind === "overstay" && (
              <>
                <AlertTriangle size={20} className="shrink-0 text-rose-600" />
                <span className="flex-1 font-medium">
                  {a.nextInMin > 0
                    ? t("overstayAlert", { table: a.table, guest: a.nextGuest, m: a.nextInMin })
                    : t("overstayNow", { table: a.table, guest: a.nextGuest })}
                </span>
              </>
            )}
            {a.kind === "cleaning" && (
              <>
                <BrushCleaning size={20} className="shrink-0 text-sky-600" />
                <span className="flex-1 font-medium">{t("cleanAlert", { table: a.table })}</span>
                <button className="btn btn-sm btn-ghost" onClick={() => onAction("clean", a.tableId)}>{t("cleanDone")}</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowItWorks() {
  const { t } = useT();
  const [show, setShow] = useState(false);
  useEffect(() => setShow(localStorage.getItem("tabletap-help") !== "hidden"), []);
  if (!show) return null;
  const hide = () => {
    localStorage.setItem("tabletap-help", "hidden");
    setShow(false);
  };
  return (
    <div className="card relative p-5">
      <button onClick={hide} aria-label={t("close")} className="absolute right-3 top-3 rounded-full p-2 text-muted hover:bg-stone-100"><X size={18} /></button>
      <div className="mb-3 flex items-center gap-2 font-bold"><Lightbulb size={18} className="text-brand" /> {t("howItWorks")}</div>
      <ol className="grid gap-3 sm:grid-cols-3">
        {(["how1", "how2", "how3"] as const).map((k, i) => (
          <li key={k} className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand">{i + 1}</span>
            <span className="pt-1 font-medium">{t(k)}</span>
          </li>
        ))}
      </ol>
      <button onClick={hide} className="btn btn-sm btn-dark mt-4">{t("gotIt")}</button>
    </div>
  );
}

export function TableSheet({ table, onLeave, onSeat, onClean }: {
  table: TableLive | null;
  onLeave: (bookingId: number) => void;
  onSeat: (t: TableLive) => void;
  onClean: (tableId: number, needs: boolean) => void;
}) {
  const { t } = useT();
  if (!table) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-muted">
        <StatusPill status={table.status} />
        <span className="inline-flex items-center gap-1 font-semibold"><Armchair size={16} /> {t("chairs", { n: table.seats })}</span>
        <span>· {t(zoneKey(table.zone))}</span>
      </div>

      {table.current && (
        <div className="card p-4">
          <div className="text-lg font-bold">{table.current.guestName}</div>
          <div className="text-muted">
            {t("people", { n: table.current.partySize })} · {t("sittingSince", { time: fmtTime(table.current.seatedAt ?? table.current.startAt) })}
          </div>
          {table.current.phone && (
            <a href={`tel:${table.current.phone}`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand"><Phone size={14} /> {table.current.phone}</a>
          )}
        </div>
      )}

      <div className="rounded-2xl bg-white/70 p-4 text-sm">
        <div className="font-bold text-muted">{t("nextBooking")}</div>
        <div className="mt-1 text-base font-semibold">
          {table.next ? `${fmtTime(table.next.startAt)} · ${table.next.guestName} · ${t("people", { n: table.next.partySize })}` : t("noNextBooking")}
        </div>
      </div>

      <div className="grid gap-3">
        {table.current && (
          <button className="btn btn-lg btn-primary" onClick={() => onLeave(table.current!.id)}>{t("guestsLeft")}</button>
        )}
        {table.status === "cleaning" && (
          <button className="btn btn-lg btn-green" onClick={() => onClean(table.id, false)}><BrushCleaning size={20} /> {t("cleanDone")}</button>
        )}
        {!table.current && table.status !== "cleaning" && (
          <>
            <button className="btn btn-lg btn-green" onClick={() => onSeat(table)}><UserRoundPlus size={20} /> {t("seatHere")}</button>
            <button className="btn btn-md btn-ghost" onClick={() => onClean(table.id, true)}>{t("markCleaning")}</button>
          </>
        )}
      </div>
    </div>
  );
}
