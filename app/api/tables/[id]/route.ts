import { handle, idOf } from "@/lib/api";
import { setCleaning } from "@/lib/repo";

export const PATCH = (req: Request, { params }: { params: { id: string } }) =>
  handle(async () => {
    const { needsCleaning } = await req.json();
    return setCleaning(idOf(params.id), Boolean(needsCleaning));
  });
