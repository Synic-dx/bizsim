"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminLogin } from "@/actions/admin";
import { Button, Field, Logo, Notice } from "@/components/ui";

export default function AdminLogin() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <Logo />
      <div className="label mt-10 text-onair">Control room</div>
      <h1 className="display mt-1 text-6xl">Admin</h1>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const res = await adminLogin(pw);
          setBusy(false);
          if (!res.ok) return setErr(res.error);
          router.replace("/admin");
          router.refresh();
        }}
      >
        <Field label="Admin password">
          <input className="field" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        </Field>
        {err ? <Notice tone="error">{err}</Notice> : null}
        <Button type="submit" variant="red" className="w-full" loading={busy} disabled={!pw}>Enter control room</Button>
      </form>
    </main>
  );
}
