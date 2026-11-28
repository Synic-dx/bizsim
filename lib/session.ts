import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const TEAM_COOKIE = "bz_team";
const ADMIN_COOKIE = "bz_admin";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

async function sign(payload: Record<string, unknown>, hours: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(secret());
}

async function verify(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload;
  } catch {
    return null;
  }
}

const cookieOpts = (hours: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: hours * 3600,
});

export async function setTeamSession(teamId: string) {
  (await cookies()).set(TEAM_COOKIE, await sign({ tid: teamId }, 24), cookieOpts(24));
}

export async function getTeamId(): Promise<string | null> {
  const p = await verify((await cookies()).get(TEAM_COOKIE)?.value);
  return typeof p?.tid === "string" ? p.tid : null;
}

export async function clearTeamSession() {
  (await cookies()).delete(TEAM_COOKIE);
}

export async function setAdminSession() {
  (await cookies()).set(ADMIN_COOKIE, await sign({ admin: true }, 8), cookieOpts(8));
}

export async function isAdmin(): Promise<boolean> {
  const p = await verify((await cookies()).get(ADMIN_COOKIE)?.value);
  return p?.admin === true;
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}
