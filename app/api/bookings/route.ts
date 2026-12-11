import { UserError } from "@/lib/db";
import { cleanName, cleanPhone, handle, partyOf } from "@/lib/api";
import { createBooking } from "@/lib/repo";

export const POST = (req: Request) =>
  handle(async () => {
    const b = await req.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? "") || !/^\d{2}:\d{2}$/.test(b.time ?? ""))
      throw new UserError("Please choose a day and a time.");
    return createBooking({
      name: cleanName(b.name, true),
      phone: cleanPhone(b.phone, true),
      party: partyOf(b.party),
      date: b.date,
      time: b.time,
      note: typeof b.note === "string" ? b.note.slice(0, 200) : undefined,
    });
  });
