import { handle, partyOf } from "@/lib/api";
import { getSuggestions } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const GET = (req: Request) =>
  handle(() => getSuggestions(partyOf(new URL(req.url).searchParams.get("party"))));
