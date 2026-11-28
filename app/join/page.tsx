import { redirect } from "next/navigation";
import { getTeamId } from "@/lib/session";
import JoinForm from "./JoinForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Join a game" };

export default async function JoinPage() {
  if (!(await getTeamId())) redirect("/login");
  return <JoinForm />;
}
