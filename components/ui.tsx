"use client";
import { useEffect, type ReactNode } from "react";
import { BrushCleaning, CheckCircle2, Clock, UtensilsCrossed, X, AlertCircle } from "lucide-react";
import { useT, type TKey } from "@/lib/i18n";
import type { TableStatus } from "@/lib/types";

export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export const fmtTime = (iso: string | Date) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export const STATUS_STYLE: Record<TableStatus, { tile: string; pill: string; dot: string; icon: typeof Clock; label: TKey }> = {
  free: { tile: "border-emerald-200 bg-emerald-50/60 hover:border-emerald-400", pill: "bg-emerald-600 text-white", dot: "bg-emerald-500", icon: CheckCircle2, label: "free" },
  eating: { tile: "border-rose-200 bg-rose-50/70 hover:border-rose-400", pill: "bg-rose-600 text-white", dot: "bg-rose-500", icon: UtensilsCrossed, label: "eating" },
  soon: { tile: "border-amber-200 bg-amber-50/70 hover:border-amber-400", pill: "bg-amber-500 text-white", dot: "bg-amber-500", icon: Clock, label: "soon" },
  cleaning: { tile: "border-sky-200 bg-sky-50/70 hover:border-sky-400", pill: "bg-sky-600 text-white", dot: "bg-sky-500", icon: BrushCleaning, label: "cleaning" },
};

export function StatusPill({ status }: { status: TableStatus }) {
  const { t } = useT();
  const s = STATUS_STYLE[status];
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${s.pill}`}>
      <Icon size={13} strokeWidth={2.5} /> {t(s.label)}
    </span>
  );
}

export function Modal({ open, onClose, title, children, footer }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg max-h-[92vh] flex flex-col bg-cream sm:rounded-3xl rounded-t-3xl shadow-lift animate-up">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
          <div className="text-xl font-bold">{title}</div>
          <button onClick={onClose} aria-label={t("close")} className="btn btn-ghost h-10 w-10 rounded-full p-0">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-line bg-white/70 px-5 py-4 sm:rounded-b-3xl">{footer}</div>}
      </div>
    </div>
  );
}

export function PartyPicker({ value, onPick, max = 8 }: { value?: number; onPick: (n: number) => void; max?: number }) {
  return (
    <div className="grid grid-cols-4 gap-3">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          onClick={() => onPick(n)}
          className={`h-20 rounded-2xl border-2 text-3xl font-bold transition active:scale-95 ${
            value === n ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand/60"
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export type ToastMsg = { text: string; kind: "ok" | "error" } | null;

export function Toast({ msg, onDone }: { msg: ToastMsg; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(onDone, 3500);
    return () => clearTimeout(id);
  }, [msg, onDone]);
  if (!msg) return null;
  const ok = msg.kind === "ok";
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 sm:bottom-8 z-[60] animate-up" role="status">
      <div className={`flex items-center gap-2 rounded-2xl px-5 py-3.5 text-[15px] font-semibold shadow-lift ${ok ? "bg-ink text-white" : "bg-rose-600 text-white"}`}>
        {ok ? <CheckCircle2 size={20} className="text-emerald-400" /> : <AlertCircle size={20} />}
        {msg.text}
      </div>
    </div>
  );
}

export function Empty({ icon: Icon, title, sub, action }: { icon: typeof Clock; title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center text-center px-6 py-12">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Icon size={28} />
      </div>
      <div className="text-lg font-bold">{title}</div>
      <p className="mt-1 max-w-sm text-muted">{sub}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
