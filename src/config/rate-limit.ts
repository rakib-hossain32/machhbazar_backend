import rateLimit from "express-rate-limit";
import { envVars } from "./env";
import type { Request, Response } from "express";

const rateLimitResponse = (req: Request, res: Response) => res.status(429).json({
  success: false,
  message: "Too many requests. Please try again later.",
  error: { code: "RATE_LIMITED" },
  requestId: req.requestId,
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: envVars.NODE_ENV === "production" ? 100 : 1000, // limit each IP
  standardHeaders: true,
  legacyHeaders: false,
});

export { limiter };

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: envVars.NODE_ENV === "production" ? 10 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: rateLimitResponse,
});

export const checkoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: envVars.NODE_ENV === "production" ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse,
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: envVars.NODE_ENV === "production" ? 30 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitResponse,
});
