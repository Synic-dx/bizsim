import Link from "next/link";
import { EventGuide } from "@/components/EventGuide";
import { CityNight } from "@/components/CityNight";
import { Notice, OnAir } from "@/components/ui";
import { PARTNERS, TOTAL_ROUNDS } from "@/lib/constants";
import { getTeamId } from "@/lib/session";
import { db } from "@/lib/supabase";
import { registrationOpen } from "@/actions/public";
import RegisterForm from "./register/RegisterForm";
import { EntryPane } from "./EntryPane";

export const dynamic = "force-dynamic";

/** Right pane: team-leader registration, or "continue" if this laptop already has a team. */
async function RegisterPane() {
  let team: { name: string; leader: string | null } | null = null;
  let open = false;
  let problem: string | null = null;
  try {
    const teamId = await getTeamId();
    if (teamId) {
      const { data } = await db().from("teams").select("name, students:created_by_student_id(name)").eq("id", teamId).maybeSingle();
      if (data) team = { name: data.name, leader: (data.students as unknown as { name: string } | null)?.name ?? null };
    }
    if (!team) open = await registrationOpen();
  } catch (e) {
    problem = e instanceof Error ? e.message : String(e);
  }

  if (team) {
    return (
      <div className="w-full max-w-sm">
        <div className="label text-up">This laptop is registered</div>
        <h2 className="display mt-1 text-5xl">{team.name}</h2>
        {team.leader ? <p className="mt-2 text-sm text-ink-400">Team leader: {team.leader}</p> : null}
        <Link href="/play" className="key key-primary mt-6 h-13 w-full text-base">Go to your channel →</Link>
        <p className="mt-3 text-center text-xs text-ink-400">You play from this browser. On another laptop, use &ldquo;Already registered&rdquo; with the leader&apos;s roll number.</p>
      </div>
    );
  }

  return (
    <EntryPane
      register={
        <div>
          <h2 className="display text-4xl xl:text-5xl">Register as team leader</h2>
          <p className="mt-1.5 text-sm text-ink-400">One person per team registers, on the laptop the team will play from.</p>
          <div className="mt-5">
            {problem ? <Notice tone="error">{problem}</Notice> : open ? <RegisterForm /> : <Notice tone="warn">Registration is closed right now. Already have a team? Use &ldquo;Already registered&rdquo; above.</Notice>}
          </div>
        </div>
      }
    />
  );
}

// ───────────────────────────── page ─────────────────────────────

export default function Home() {
  return (
    <main className="overflow-x-hidden">
      {/* ── Hero: one screen ── */}
      <div className="relative isolate grid min-h-dvh lg:h-dvh lg:grid-cols-[1.15fr_1fr]">
        <CityNight className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" />
        {/* keep the headline readable over the skyline */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-ink-950/70 lg:bg-transparent lg:bg-gradient-to-r lg:from-ink-950/80 lg:via-ink-950/25 lg:to-ink-950/60" />
        <section className="relative flex flex-col justify-between overflow-hidden border-ink-800 px-6 pb-6 pt-8 sm:px-10 lg:border-r lg:px-14 lg:py-12">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 animate-sweep bg-gradient-to-b from-transparent via-white/[0.025] to-transparent" />
          <OnAir live label="Final Round · Live event" className="self-start" />

          <div className="my-10 lg:my-0">
            <h1 className="display text-[clamp(3.25rem,9vw,8.5rem)]">
              Business
              <br />
              <span className="text-amber">Simulation</span>
              <br />
              Game
            </h1>
            <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-medium text-ink-200 sm:text-lg">
              {PARTNERS.map((p, i) => (
                <span key={p} className="flex items-center gap-3">
                  {i > 0 ? <span className="text-onair" aria-hidden>×</span> : null}
                  {p}
                </span>
              ))}
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-400 sm:text-base">
              Run a TV channel for {TOTAL_ROUNDS} nights. Pick shows, spend on marketing, attack rivals. Most cash wins.
            </p>
          </div>

          <div className="flex items-end justify-between gap-6">
            <a href="#how" className="group flex items-center gap-3 text-sm text-ink-300 hover:text-paper">
              <span className="grid size-9 place-items-center rounded-full border border-ink-600 transition-colors group-hover:border-amber">
                <svg viewBox="0 0 16 16" className="size-4 animate-bounce" aria-hidden><path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
              </span>
              How the event runs
            </a>
            <nav className="flex gap-4 text-sm text-ink-400">
              <Link href="/teams" className="hover:text-paper">Teams</Link>
              <Link href="/leaderboard" className="hover:text-paper">Leaderboard</Link>
            </nav>
          </div>
        </section>

        <section className="flex flex-col bg-ink-950/55 px-5 py-8 backdrop-blur-md sm:px-10 lg:overflow-y-auto lg:py-6">
          {/* m-auto centres when it fits and scrolls from the top when it doesn't (items-center would clip the top) */}
          <div className="m-auto flex w-full justify-center">
            <RegisterPane />
          </div>
        </section>
      </div>

      <EventGuide />
    </main>
  );
}
