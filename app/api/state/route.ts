import { handle } from "@/lib/api";
import { getState } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const GET = () => handle(getState);
