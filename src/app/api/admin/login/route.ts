import { NextResponse } from "next/server";
import { z } from "zod";

import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSessionToken,
  isAdminAuthConfigured,
  verifyAdminCredentials,
} from "@/lib/admin-auth";
import { clientKey, rateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your admin username.").max(120),
  password: z.string().min(1, "Enter your admin password.").max(256),
});

const RATE_LIMIT = { limit: 8, windowMs: 60_000 } as const;

export async function POST(request: Request) {
  const limit = rateLimit(`admin-login:${clientKey(request.headers)}`, RATE_LIMIT);

  if (!limit.ok) {
    const seconds = Math.max(1, limit.retryAfter);
    return NextResponse.json(
      {
        error: `Too many sign-in attempts. Please wait ${seconds} seconds and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
      },
    );
  }

  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Admin authentication is not configured yet. Set ADMIN_PASSWORD in .env.local to enable the admin portal.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Unable to read sign-in request." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const valid = verifyAdminCredentials(
    parsed.data.username,
    parsed.data.password,
  );

  if (!valid) {
    return NextResponse.json(
      { error: "Incorrect username or password." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const token = createAdminSessionToken();
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );

  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
  });

  return response;
}
