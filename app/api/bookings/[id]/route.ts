import { UserError } from "@/lib/db";
import { handle, idOf } from "@/lib/api";
import { updateBooking } from "@/lib/repo";

export const PATCH = (req: Request, { params }: { params: { id: string } }) =>
  handle(async () => {
    const { action } = await req.json();
    if (!["leave", "cancel", "no_show"].includes(action)) throw new UserError("Unknown action.");
    return updateBooking(idOf(params.id), action);
  });
