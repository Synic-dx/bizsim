import { redirect } from "next/navigation";

// Teams no longer type a game code: a registered laptop joins the open game by itself.
export default function JoinPage() {
  redirect("/play");
}
