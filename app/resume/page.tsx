import { ResumeForm } from "./ResumeForm";
import ResumeClient from "./ResumeClient";
import { Logo } from "@/components/ui";

// Unlisted: not linked anywhere on the site and kept out of search engines.
// Organisers share /resume with a team leader who needs to sign back in on a new laptop.
export const metadata = { title: "Resume your team", robots: { index: false, follow: false } };

export default async function ResumePage({ searchParams }: { searchParams: Promise<{ team?: string; code?: string }> }) {
  const { team, code } = await searchParams;
  // An organiser's login link (/resume?team=…&code=…) signs in automatically.
  if (team || code) return <ResumeClient team={team ?? ""} code={code ?? ""} />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-5 py-10">
      <Logo />
      <ResumeForm />
    </main>
  );
}
