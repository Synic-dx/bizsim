import { NextResponse, type NextRequest } from "next/server";
import { savePlan, setReady } from "@/actions/team";
import type { PlanDraft } from "@/lib/rules";

/**
 * Team writes as plain POSTs. Server actions are tied to a build: after a deploy, an open
 * page keeps calling the old action id and every save fails until reload. A fixed URL keeps
 * working across deploys. Auth is the session cookie (checked inside savePlan / setReady).
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }
  let res: unknown;
  if (action === "save") res = await savePlan((body as { plan: PlanDraft }).plan);
  else if (action === "ready") res = await setReady(!!(body as { ready: boolean }).ready);
  else return NextResponse.json({ ok: false, error: "Unknown action." }, { status: 404 });
  return NextResponse.json(res, { headers: { "Cache-Control": "no-store" } });
}
