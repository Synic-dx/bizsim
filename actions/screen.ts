"use server";

import { getGameByCode } from "@/lib/game";
import { buildPublicView, type PublicView } from "@/lib/view";
import type { Result } from "./public";

/** Read-only big screen state. Needs the game's secret screen key. */
export async function getScreenState(code: string, key: string): Promise<Result<PublicView>> {
  try {
    const game = await getGameByCode(code);
    if (!game || !key || game.screen_key !== key) return { ok: false, error: "Wrong screen link. Copy it again from the admin Games page." };
    const { view } = await buildPublicView(game, { withStandings: true });
    return { ok: true, data: view };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
