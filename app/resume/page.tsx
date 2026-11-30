import ResumeClient from "./ResumeClient";

export const metadata = { title: "Sign this laptop in" };

export default async function ResumePage({ searchParams }: { searchParams: Promise<{ team?: string; code?: string }> }) {
  const { team, code } = await searchParams;
  return <ResumeClient team={team ?? ""} code={code ?? ""} />;
}
