import { z } from "zod";

const email = z.string().trim().email().transform((value) => value.toLowerCase());
const strongPassword = z.string().min(8).max(128).regex(/[a-z]/, "Password must contain a lowercase letter").regex(/[A-Z]/, "Password must contain an uppercase letter").regex(/\d/, "Password must contain a number").regex(/[^A-Za-z0-9]/, "Password must contain a special character");
export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email, password: strongPassword });
export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
export const emailOtpSchema = z.object({ email, otp: z.string().regex(/^\d{6}$/) });
export const emailOnlySchema = z.object({ email });
export const resetPasswordSchema = z.object({ email, otp: z.string().regex(/^\d{6}$/), newPassword: strongPassword });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: strongPassword }).refine((value) => value.currentPassword !== value.newPassword, { path: ["newPassword"], message: "New password must be different" });
