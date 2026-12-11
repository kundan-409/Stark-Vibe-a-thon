"use client";
import { useEffect, useState } from "react";
import { Armchair, ArrowLeft, Hourglass, Loader2, Sparkles, Users } from "lucide-react";
import { useT, zoneKey } from "@/lib/i18n";
import type { Suggestion } from "@/lib/types";
import { Modal, PartyPicker, api } from "./ui";

export type SeatInit = {
  party?: number;
  tableId?: number;
  tableName?: string;
  tableSeats?: number;
  bookingId?: number;
  waitlistId?: number;
  name?: string;
  phone?: string;
};

type SuggestRes = { suggestions: Suggestion[]; waitMin: number; biggestTable: number };

export function SeatFlow({ init, onClose, onDone, onError }: {
  init: SeatInit | null;
  onClose: () => void;
  onDone: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { t } = useT();
  const [party, setParty] = useState<number | undefined>();
  const [res, setRes] = useState<SuggestRes | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [waitForm, setWaitForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!init) return;
    setParty(init.party);
    setName(init.name ?? "");
    setPhone(init.phone ?? "");
    setRes(null);
    setWaitForm(false);
    setErr("");
  }, [init]);

  useEffect(() => {
    if (!init || !party || init.tableId) return;
    setLoading(true);
    api<SuggestRes>(`/api/suggest?party=${party}`)
      .then(setRes)
      .catch((e) => onError(e.message))
      .finally(() => setLoading(false));
  }, [init, party, onError]);

  if (!init) return null;

  const seat = async (tableId: number, tableName: string) => {
    setBusy(true);
    try {
      await api("/api/seat", "POST", { tableId, party, name, phone, bookingId: init.bookingId, waitlistId: init.waitlistId });
      onDone(t("seated", { table: tableName }));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const addWaiting = async () => {
    if (name.trim().length < 2) return setErr(t("nameError"));
    if (phone && !/^\+?\d{10,13}$/.test(phone.replace(/[\s-]/g, ""))) return setErr(t("phoneError"));
    setBusy(true);
    try {
      await api("/api/waitlist", "POST", { name, phone, party });
      onDone(t("addedWaiting", { name }));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const showPicker = !party;
  const forced = init.tableId && init.tableName;
  const none = res && res.suggestions.length === 0;
  const tooBig = res && party && party > res.biggestTable;
  const canWaitlist = !init.bookingId && !init.waitlistId && !forced;

  const title = showPicker ? t("howMany") : (
    <span className="flex items-center gap-2">
      {!init.party && (
        <button onClick={() => { setParty(undefined); setRes(null); setWaitForm(false); }} className="btn btn-ghost h-9 w-9 rounded-full p-0" aria-label={t("back")}>
          <ArrowLeft size={18} />
        </button>
      )}
      <Users size={20} className="text-brand" /> {t("people", { n: party! })}
    </span>
  );

  return (
    <Modal open onClose={onClose} title={title}>
      {showPicker && <PartyPicker value={party} onPick={setParty} />}

      {!showPicker && forced && (
        <div className="space-y-4">
          <NameField name={name} setName={setName} />
          <button className="btn btn-lg btn-green w-full" disabled={busy || (init.tableSeats ?? 99) < party!} onClick={() => seat(init.tableId!, init.tableName!)}>
            {busy && <Loader2 className="animate-spin" size={18} />} {t("seatAt", { table: init.tableName! })}
          </button>
          {(init.tableSeats ?? 99) < party! && <p className="text-center font-semibold text-rose-700">{t("chairs", { n: init.tableSeats! })}</p>}
        </div>
      )}

      {!showPicker && !forced && loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-muted"><Loader2 className="animate-spin" /> {t("finding")}</div>
      )}

      {!showPicker && !forced && res && !loading && !waitForm && !none && (
        <div className="space-y-4">
          <div className="text-sm font-bold uppercase tracking-wider text-muted flex items-center gap-1.5"><Sparkles size={15} className="text-brand" /> {t("bestTable")}</div>
          <SuggestionCard s={res.suggestions[0]} best busy={busy} onSeat={seat} />
          {!init.waitlistId && !init.bookingId && <NameField name={name} setName={setName} />}
          {res.suggestions.length > 1 && (
            <>
              <div className="pt-2 text-sm font-bold uppercase tracking-wider text-muted">{t("otherTables")}</div>
              <div className="grid gap-3">
                {res.suggestions.slice(1).map((s) => <SuggestionCard key={s.tableId} s={s} busy={busy} onSeat={seat} />)}
              </div>
            </>
          )}
          {canWaitlist && (
            <button onClick={() => setWaitForm(true)} className="w-full pt-2 text-center text-sm font-semibold text-brand underline-offset-4 hover:underline">
              {t("addWaitingInstead")}
            </button>
          )}
        </div>
      )}

      {!showPicker && !forced && res && !loading && (none || waitForm) && (
        <div className="space-y-4">
          {none && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
              <Hourglass className="mx-auto mb-2 text-amber-600" size={30} />
              <div className="text-lg font-bold">{tooBig ? t("tooBig", { n: party! }) : t("noTableNow")}</div>
              {!tooBig && res.waitMin >= 0 && (
                <div className="mt-1 text-2xl font-extrabold text-amber-700">
                  {res.waitMin <= 5 ? t("waitSoon") : t("waitAbout", { m: res.waitMin })}
                </div>
              )}
            </div>
          )}
          {canWaitlist && !tooBig && (
            <>
              <div>
                <label className="label" htmlFor="wname">{t("guestName")}</label>
                <input id="wname" className="input" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} autoComplete="off" />
              </div>
              <div>
                <label className="label" htmlFor="wphone">{t("phone")} <span className="font-normal">({t("optional")})</span></label>
                <input id="wphone" className="input" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(""); }} />
              </div>
              {err && <p className="font-semibold text-rose-700">{err}</p>}
              <button className="btn btn-lg btn-primary w-full" disabled={busy} onClick={addWaiting}>
                {busy && <Loader2 className="animate-spin" size={18} />} <Hourglass size={18} /> {t("addToWaiting")}
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

function NameField({ name, setName }: { name: string; setName: (v: string) => void }) {
  const { t } = useT();
  return (
    <div>
      <label className="label" htmlFor="sname">{t("guestName")} <span className="font-normal">({t("optional")})</span></label>
      <input id="sname" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
    </div>
  );
}

function SuggestionCard({ s, best, busy, onSeat }: { s: Suggestion; best?: boolean; busy: boolean; onSeat: (id: number, name: string) => void }) {
  const { t } = useT();
  const fit = { perfect: t("fitPerfect"), good: t("fitGood"), big: t("fitBig") }[s.fit];
  const windowText = s.freeForMin === null ? t("freeLong") : t("freeFor", { m: s.freeForMin });
  return (
    <div className={`rounded-2xl border-2 bg-white p-4 ${best ? "border-emerald-500 shadow-card" : "border-line"}`}>
      <div className="flex items-center gap-4">
        <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-2xl font-extrabold ${best ? "bg-emerald-600 text-white" : "bg-stone-100"}`}>{s.tableName}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-bold"><Armchair size={16} /> {t("chairs", { n: s.seats })} · {t(zoneKey(s.zone))}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs font-bold">
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800">{fit}</span>
            <span className={`rounded-full px-2 py-1 ${s.freeForMin !== null && s.freeForMin < 90 ? "bg-amber-50 text-amber-800" : "bg-stone-100 text-muted"}`}>{windowText}</span>
          </div>
        </div>
      </div>
      <button className={`btn ${best ? "btn-lg btn-green" : "btn-md btn-ghost"} mt-4 w-full`} disabled={busy} onClick={() => onSeat(s.tableId, s.tableName)}>
        {busy && best && <Loader2 className="animate-spin" size={18} />} {t("seatAt", { table: s.tableName })}
      </button>
    </div>
  );
}
