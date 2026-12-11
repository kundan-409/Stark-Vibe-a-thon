"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarCheck2, CheckCircle2, Loader2 } from "lucide-react";
import { useT, type TKey } from "@/lib/i18n";
import type { Slot } from "@/lib/types";
import { Modal, PartyPicker, api } from "./ui";

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const to12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const NOTES: TKey[] = ["noteBirthday", "noteBaby", "noteWheelchair", "noteQuiet"];

export function BookingFlow({ open, onClose, onDone, onError }: {
  open: boolean;
  onClose: () => void;
  onDone: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { t, lang } = useT();
  const [step, setStep] = useState(1);
  const [party, setParty] = useState<number>();
  const [date, setDate] = useState(iso(new Date()));
  const [time, setTime] = useState<string>();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState<TKey[]>([]);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ table: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1); setParty(undefined); setDate(iso(new Date())); setTime(undefined);
    setName(""); setPhone(""); setNotes([]); setErrors({}); setResult(null);
  }, [open]);

  useEffect(() => {
    if (!open || !party || step !== 2) return;
    setSlots(null);
    api<{ slots: Slot[] }>(`/api/bookings/slots?date=${date}&party=${party}`)
      .then((r) => setSlots(r.slots))
      .catch((e) => onError(e.message));
  }, [open, party, date, step, onError]);

  const days = useMemo(() => {
    const out: { date: string; label: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const label = i === 0 ? t("today") : i === 1 ? t("tomorrow") : d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric" });
      out.push({ date: iso(d), label });
    }
    return out;
  }, [t, lang]);

  if (!open) return null;

  const submit = async () => {
    const e: typeof errors = {};
    if (name.trim().length < 2) e.name = t("nameError");
    if (!/^\+?\d{10,13}$/.test(phone.replace(/[\s-]/g, ""))) e.phone = t("phoneError");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await api<{ table: string }>("/api/bookings", "POST", {
        name, phone, party, date, time, note: notes.map((k) => t(k)).join(", "),
      });
      setResult(r);
      onDone("");
    } catch (err) {
      onError((err as Error).message);
      if ((err as Error).message.includes("table")) setStep(2);
    } finally {
      setBusy(false);
    }
  };

  const visible = (slots ?? []).filter((s) => !s.past);
  const groups = [
    { key: "afternoon" as const, items: visible.filter((s) => Number(s.time.slice(0, 2)) < 17) },
    { key: "evening" as const, items: visible.filter((s) => Number(s.time.slice(0, 2)) >= 17) },
  ];
  const dayLabel = days.find((d) => d.date === date)?.label ?? date;

  const header = result ? t("bookingDone") : (
    <span className="flex items-center gap-2">
      {step > 1 && (
        <button onClick={() => setStep(step - 1)} className="btn btn-ghost h-9 w-9 rounded-full p-0" aria-label={t("back")}><ArrowLeft size={18} /></button>
      )}
      <span>
        <span className="block text-xs font-bold uppercase tracking-wider text-brand">{t("step", { n: step })}</span>
        {step === 1 ? t("howMany") : step === 2 ? t("whichTime") : t("guestDetails")}
      </span>
    </span>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={header}
      footer={
        result ? (
          <button className="btn btn-lg btn-dark w-full" onClick={onClose}>{t("done")}</button>
        ) : step === 3 ? (
          <button className="btn btn-lg btn-primary w-full" disabled={busy} onClick={submit}>
            {busy && <Loader2 className="animate-spin" size={18} />} <CalendarCheck2 size={20} /> {t("confirmBooking")}
          </button>
        ) : undefined
      }
    >
      {result && (
        <div className="py-6 text-center">
          <CheckCircle2 size={64} className="mx-auto text-emerald-600" />
          <div className="mt-3 text-2xl font-extrabold">{t("bookingDoneSub", { table: result.table, guest: name })}</div>
          <div className="mt-2 text-lg text-muted">{dayLabel} · {to12(time!)} · {t("people", { n: party! })}</div>
        </div>
      )}

      {!result && step === 1 && <PartyPicker value={party} onPick={(n) => { setParty(n); setTime(undefined); setStep(2); }} />}

      {!result && step === 2 && (
        <div className="space-y-5">
          <div>
            <div className="label">{t("whichDay")}</div>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
              {days.map((d) => (
                <button key={d.date} onClick={() => { setDate(d.date); setTime(undefined); }}
                  className={`h-12 shrink-0 rounded-xl border-2 px-4 font-bold ${date === d.date ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          {!slots && <div className="flex items-center justify-center py-10 text-muted"><Loader2 className="animate-spin" /></div>}
          {slots && visible.filter((s) => s.available).length === 0 && (
            <p className="rounded-2xl bg-white p-5 text-center font-semibold text-muted">{t("noSlots")}</p>
          )}
          {slots && groups.map((g) => g.items.length > 0 && (
            <div key={g.key}>
              <div className="label">{t(g.key)}</div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {g.items.map((s) => (
                  <button key={s.time} disabled={!s.available}
                    onClick={() => { setTime(s.time); setStep(3); }}
                    className={`h-14 rounded-xl border-2 font-bold transition ${
                      !s.available ? "border-transparent bg-stone-100 text-stone-400 line-through"
                      : time === s.time ? "border-brand bg-brand text-white" : "border-emerald-200 bg-white hover:border-emerald-500"}`}>
                    {to12(s.time)}
                    {!s.available && <span className="block text-[10px] no-underline">{t("full")}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!result && step === 3 && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4 font-bold">{dayLabel} · {to12(time!)} · {t("people", { n: party! })}</div>
          <div>
            <label className="label" htmlFor="bname">{t("guestName")}</label>
            <input id="bname" className="input" value={name} autoComplete="off" onChange={(e) => { setName(e.target.value); setErrors({ ...errors, name: undefined }); }} />
            {errors.name && <p className="mt-1 font-semibold text-rose-700">{errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="bphone">{t("phone")}</label>
            <input id="bphone" className="input" inputMode="tel" placeholder="98XXXXXXXX" value={phone} onChange={(e) => { setPhone(e.target.value); setErrors({ ...errors, phone: undefined }); }} />
            {errors.phone && <p className="mt-1 font-semibold text-rose-700">{errors.phone}</p>}
          </div>
          <div>
            <div className="label">{t("specialNote")} <span className="font-normal">({t("optional")})</span></div>
            <div className="flex flex-wrap gap-2">
              {NOTES.map((k) => {
                const on = notes.includes(k);
                return (
                  <button key={k} onClick={() => setNotes(on ? notes.filter((x) => x !== k) : [...notes, k])}
                    className={`h-11 rounded-full border-2 px-4 font-semibold ${on ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-white"}`}>
                    {t(k)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
