"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/actions/public";
import { ColorBars, Logo, Notice } from "@/components/ui";

/** Opens an organiser-issued login link and signs this laptop in as the team. */
export default function ResumeClient({ team, code }: { team: string; code: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!team || !code) {
      setError("This link is incomplete. Ask an organiser for a new one.");
      return;
    }
    login(team, code).then((res) => {
      if (res.ok) router.replace("/play");
      else setError(`${res.error} Ask an organiser for a new link.`);
    });
  }, [team, code, router]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5">
      <Logo />
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : (
        <div className="text-center">
          <ColorBars className="mx-auto h-14 w-24 rounded-sm" animated />
          <p className="label mt-4">Signing in {team}…</p>
        </div>
      )}
    </main>
  );
}
