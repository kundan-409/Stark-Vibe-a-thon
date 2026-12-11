import { UserError } from "@/lib/db";
import { handle, partyOf } from "@/lib/api";
import { getSlots } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const GET = (req: Request) =>
  handle(async () => {
    const p = new URL(req.url).searchParams;
    const date = p.get("date") ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new UserError("Invalid date.");
    return getSlots(date, partyOf(p.get("party")));
  });
