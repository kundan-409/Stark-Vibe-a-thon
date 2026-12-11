import { cleanName, cleanPhone, handle, idOf, partyOf } from "@/lib/api";
import { seatParty } from "@/lib/repo";

export const POST = (req: Request) =>
  handle(async () => {
    const b = await req.json();
    return seatParty({
      tableId: idOf(b.tableId),
      party: partyOf(b.party),
      name: cleanName(b.name, false),
      phone: cleanPhone(b.phone, false),
      bookingId: b.bookingId ? idOf(b.bookingId) : undefined,
      waitlistId: b.waitlistId ? idOf(b.waitlistId) : undefined,
    });
  });
