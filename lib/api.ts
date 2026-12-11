import { NextResponse } from "next/server";
import { UserError } from "./db";

/** Wraps a route: friendly messages for staff, details only in the server log. */
export async function handle(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json(await fn());
  } catch (err) {
    if (err instanceof UserError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    const msg = (err as { code?: string }).code === "ECONNREFUSED"
      ? "Cannot reach the database. Is PostgreSQL running?"
      : "Something went wrong. Please try again.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export function partyOf(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 20) throw new UserError("Number of people must be between 1 and 20.");
  return n;
}

export function idOf(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new UserError("Invalid id.");
  return n;
}

export function cleanName(v: unknown, required: boolean): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && s.length < 2) throw new UserError("Please write the guest's name.");
  if (s.length > 60) throw new UserError("Name is too long.");
  return s;
}

export function cleanPhone(v: unknown, required: boolean): string {
  const s = typeof v === "string" ? v.replace(/[\s-]/g, "") : "";
  if (!s && !required) return "";
  if (!/^\+?\d{10,13}$/.test(s)) throw new UserError("Phone number should have 10 digits.");
  return s;
}
