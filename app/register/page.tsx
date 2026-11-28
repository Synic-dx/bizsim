import { registrationOpen } from "@/actions/public";
import { Logo, Notice } from "@/components/ui";
import Link from "next/link";
import RegisterForm from "./RegisterForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Register" };

export default async function RegisterPage() {
  let open = false;
  let err: string | null = null;
  try {
    open = await registrationOpen();
  } catch (e) {
    err = e instanceof Error ? e.message : String(e);
  }
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 pb-20 pt-5">
      <nav className="flex items-center justify-between gap-3">
        <Logo />
        <Link href="/login" className="key key-ghost min-h-9 shrink-0 whitespace-nowrap px-3 text-sm"><span className="hidden sm:inline">Have a team?&nbsp;</span>Log in</Link>
      </nav>
      <h1 className="display mt-10 text-5xl sm:text-6xl">Register your channel</h1>
      <p className="mt-3 text-ink-300">One person registers for the whole team. Teams have 1 to 3 people.</p>
      <div className="mt-8">
        {err ? <Notice tone="error">{err}</Notice> : open ? <RegisterForm /> : <Notice tone="warn">Registration is closed right now. Ask Analytica if you still need a team.</Notice>}
      </div>
    </main>
  );
}
