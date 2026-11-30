import { redirect } from "next/navigation";

// There is no team login: the team leader registers on the laptop the team plays from.
// Organisers can re-link a laptop with a login link from Admin → Teams (/resume).
export default function LoginPage() {
  redirect("/");
}
