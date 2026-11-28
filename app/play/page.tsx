import { redirect } from "next/navigation";
import { getTeamId } from "@/lib/session";
import PlayClient from "./PlayClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "My channel" };

export default async function PlayPage() {
  const id = await getTeamId();
  if (!id) redirect("/login");
  return <PlayClient teamId={id} />;
}
