import { NextResponse, type NextRequest } from "next/server";
import { getMyState } from "@/actions/team";
import { getScreenState } from "@/actions/screen";
import { getLeaderboards, getLiveControl } from "@/actions/admin";
import { publicLeaderboard } from "@/actions/public";

/**
 * Live polling endpoint. Server actions run one at a time per browser, so polling through them
 * made real clicks (save plan, lock in, admin buttons) wait behind a poll. Plain GETs run in
 * parallel. Auth is the same: these functions check the session cookie themselves.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const q = req.nextUrl.searchParams;
  const game = q.get("game") ?? "";
  let body: unknown;
  switch (kind) {
    case "me": body = await getMyState(); break;
    case "screen": body = await getScreenState(q.get("code") ?? "", q.get("key") ?? ""); break;
    case "control": body = await getLiveControl(game); break;
    case "leaderboards": body = await getLeaderboards(game); break;
    case "public-leaderboard": body = await publicLeaderboard(); break;
    default: return NextResponse.json({ ok: false, error: "Unknown feed" }, { status: 404 });
  }
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
