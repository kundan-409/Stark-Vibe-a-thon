import { handle, idOf } from "@/lib/api";
import { removeFromWaitlist } from "@/lib/repo";

export const DELETE = (_req: Request, { params }: { params: { id: string } }) =>
  handle(() => removeFromWaitlist(idOf(params.id)));
