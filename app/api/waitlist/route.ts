import { cleanName, cleanPhone, handle, partyOf } from "@/lib/api";
import { addToWaitlist } from "@/lib/repo";

export const POST = (req: Request) =>
  handle(async () => {
    const b = await req.json();
    return addToWaitlist({ name: cleanName(b.name, true), phone: cleanPhone(b.phone, false), party: partyOf(b.party) });
  });
