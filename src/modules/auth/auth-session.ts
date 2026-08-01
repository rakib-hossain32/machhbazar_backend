import type { Request } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../../lib/auth";

const SESSION_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
] as const;

const getSessionToken = (req: Request): string | undefined => {
  for (const cookieName of SESSION_COOKIE_NAMES) {
    const value = req.cookies?.[cookieName];

    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  return undefined;
};

export const getRequestSession = async (req: Request) => {
  const headers = fromNodeHeaders(req.headers);
  const sessionToken = getSessionToken(req);

  // The bearer plugin normalizes both Better Auth signed cookies and legacy
  // raw session tokens before Better Auth validates them.
  if (sessionToken) {
    headers.set("authorization", `Bearer ${sessionToken}`);
  }

  return auth.api.getSession({
    headers,
    query: { disableCookieCache: true },
  });
};

export const getRequestAuthHeaders = (req: Request): Headers => {
  const headers = fromNodeHeaders(req.headers);
  const sessionToken = getSessionToken(req);

  if (sessionToken) {
    headers.set("authorization", `Bearer ${sessionToken}`);
  }

  return headers;
};
