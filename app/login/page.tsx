import Link from "next/link";
import { LoginForm } from "@/components/LoginForm";
import { Logo } from "@/components/ui";

export const metadata = { title: "Team login" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-16 pt-5">
      <nav className="flex items-center justify-between gap-3">
        <Logo />
        <Link href="/register" className="key key-ghost min-h-9 shrink-0 px-3 text-sm">Register</Link>
      </nav>
      <div className="my-auto py-10">
        <div className="label text-amber">Team login</div>
        <h1 className="display mt-2 text-5xl sm:text-6xl">Back on air</h1>
        <div className="mt-8">
          <LoginForm autoFocus />
        </div>
        <p className="mt-4 text-center text-sm text-ink-400">Forgot the passcode? An admin can reset it.</p>
      </div>
    </main>
  );
}
