import "server-only";
import { AuthError } from "next-auth";
import { auth, signIn, signOut } from "@/auth";

/**
 * Session helpers on top of Auth.js (NextAuth v5).
 * One signed JWT session per browser: either a team or an admin.
 */

export async function getTeamId(): Promise<string | null> {
  const s = await auth();
  return s?.user?.role === "team" && s.user.teamId ? s.user.teamId : null;
}

export async function isAdmin(): Promise<boolean> {
  const s = await auth();
  return s?.user?.role === "admin" && (s.user.adminUntil ?? 0) > Date.now();
}

/** Sign a team in. Returns an error message, or null on success. */
export async function signInTeam(name: string, passcode: string): Promise<string | null> {
  try {
    await signIn("team", { name, passcode, redirect: false });
    return null;
  } catch (e) {
    return authMessage(e);
  }
}

/** Resume as team leader (team name + leader's roll number). Returns an error message, or null on success. */
export async function signInLeader(name: string, roll: string): Promise<string | null> {
  try {
    await signIn("leader", { name, roll, redirect: false });
    return null;
  } catch (e) {
    return authMessage(e);
  }
}

/** Sign an admin in. Returns an error message, or null on success. */
export async function signInAdmin(password: string): Promise<string | null> {
  try {
    await signIn("admin", { password, redirect: false });
    return null;
  } catch (e) {
    return authMessage(e);
  }
}

export async function endSession() {
  await signOut({ redirect: false });
}

function authMessage(e: unknown): string {
  if (e instanceof AuthError) {
    const code = (e as AuthError & { code?: string }).code;
    if (code && code !== "credentials") return code;
    return "Login failed.";
  }
  throw e;
}
