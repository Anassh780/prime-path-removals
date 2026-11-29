import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "phr_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

interface AdminSessionPayload {
  sub: string;
  exp: number;
}

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() ?? "";
}

function getAdminUsername(): string {
  return process.env.ADMIN_USERNAME?.trim() || "admin";
}

function getSigningSecret(): string {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit) return explicit;

  const fallbackSeed = `${getAdminPassword()}:${process.env.SUPABASE_SERVICE_ROLE_KEY ?? "phr-local"}`;
  return crypto.createHash("sha256").update(fallbackSeed).digest("hex");
}

export function isAdminAuthConfigured(): boolean {
  return getAdminPassword().length > 0;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    // Compare against same-length dummy buffer to avoid leaking length via timing
    crypto.timingSafeEqual(aBuf, Buffer.alloc(aBuf.length));
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function verifyAdminCredentials(
  username: string,
  password: string,
): boolean {
  if (!isAdminAuthConfigured()) return false;
  const expectedUser = getAdminUsername();
  const expectedPass = getAdminPassword();

  const userOk = timingSafeEqualString(username.trim(), expectedUser);
  const passOk = timingSafeEqualString(password, expectedPass);
  return userOk && passOk;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createAdminSessionToken(): string {
  const payload: AdminSessionPayload = {
    sub: getAdminUsername(),
    exp: Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null,
): AdminSessionPayload | null {
  if (!token || !isAdminAuthConfigured()) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = signPayload(encoded);
  if (!timingSafeEqualString(signature, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as AdminSessionPayload;

    if (
      typeof decoded.sub !== "string" ||
      typeof decoded.exp !== "number" ||
      decoded.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}
