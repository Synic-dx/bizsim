import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/supabase";

type Role = "team" | "admin";

declare module "next-auth" {
  interface User {
    role?: Role;
  }
  interface Session {
    user: { role?: Role; teamId?: string; adminUntil?: number } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: Role;
    teamId?: string;
    adminUntil?: number;
  }
}

/** Carries a readable reason ("Wrong team name or passcode.") back to the login form. */
export class LoginError extends CredentialsSignin {
  constructor(message: string) {
    super(message);
    this.code = message;
  }
}

const ADMIN_HOURS = 8;
// Teams have no login: the laptop they registered on stays signed in for the whole event window.
const TEAM_HOURS = 24 * 30;

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.SESSION_SECRET,
  trustHost: true,
  session: { strategy: "jwt", maxAge: TEAM_HOURS * 3600 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      id: "team",
      name: "Team",
      credentials: { name: { label: "Team name" }, passcode: { label: "Passcode", type: "password" } },
      // Passcode check + 5-strike lockout live in the database (login_team).
      authorize: async (c) => {
        const name = String(c?.name ?? "");
        const passcode = String(c?.passcode ?? "");
        if (!name.trim() || !passcode) throw new LoginError("Enter your team name and passcode.");
        const { data, error } = await db().rpc("login_team", { p_name: name, p_passcode: passcode });
        if (error) throw new LoginError(error.message);
        const res = data as { ok: boolean; team_id?: string; error?: string };
        if (!res.ok || !res.team_id) throw new LoginError(res.error ?? "Login failed.");
        return { id: res.team_id, name: name.trim(), role: "team" };
      },
    }),
    Credentials({
      id: "leader",
      name: "Team leader",
      credentials: { name: { label: "Team name" }, roll: { label: "Leader's roll number" } },
      // Resume on any laptop: team name + the leader's roll number (lockout in resume_team).
      authorize: async (c) => {
        const name = String(c?.name ?? "");
        const roll = String(c?.roll ?? "");
        if (!name.trim() || !roll.trim()) throw new LoginError("Enter your team name and your roll number.");
        const { data, error } = await db().rpc("resume_team", { p_name: name, p_roll: roll });
        if (error) throw new LoginError(error.message);
        const res = data as { ok: boolean; team_id?: string; name?: string; error?: string };
        if (!res.ok || !res.team_id) throw new LoginError(res.error ?? "Could not sign in.");
        return { id: res.team_id, name: res.name ?? name.trim(), role: "team" };
      },
    }),
    Credentials({
      id: "admin",
      name: "Admin",
      credentials: { password: { label: "Admin password", type: "password" } },
      authorize: async (c) => {
        const expected = process.env.ADMIN_PASSWORD;
        if (!expected) throw new LoginError("ADMIN_PASSWORD is not set on the server.");
        const a = new TextEncoder().encode(String(c?.password ?? ""));
        const b = new TextEncoder().encode(expected);
        let diff = a.length ^ b.length;
        for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
        if (diff !== 0) {
          await new Promise((r) => setTimeout(r, 600));
          throw new LoginError("Wrong admin password.");
        }
        return { id: "admin", name: "Admin", role: "admin" };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.teamId = user.role === "team" ? user.id : undefined;
        token.adminUntil = user.role === "admin" ? Date.now() + ADMIN_HOURS * 3600 * 1000 : undefined;
      }
      return token;
    },
    session({ session, token }) {
      session.user.role = token.role;
      session.user.teamId = token.teamId;
      session.user.adminUntil = token.adminUntil;
      return session;
    },
  },
});
