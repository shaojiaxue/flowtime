import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { getDb } from "./queries/connection";
import { users } from "@db/schema";

const JWT_SECRET = () => new TextEncoder().encode(process.env.JWT_SECRET || "flowtime-local-secret-change-in-production");
const COOKIE_NAME = "ft_sid";

export interface SessionPayload {
  userId: number;
}

// Sign JWT token
export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ userId: payload.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1y")
    .sign(JWT_SECRET());
}

// Verify JWT token
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET(), { clockTolerance: 60 });
    return { userId: payload.userId as number };
  } catch {
    return null;
  }
}

// Authenticate request from cookie
export async function authenticateRequest(cookieHeader: string | undefined) {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  const payload = await verifySessionToken(match[1]);
  if (!payload) return null;

  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
  return user || null;
}

// Get cookie name for setting in responses
export function getCookieName(): string {
  return COOKIE_NAME;
}

// Build Set-Cookie header value
export function buildSetCookie(value: string): string {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}`;
}

// Build clear-cookie header (for logout)
export function buildClearCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
