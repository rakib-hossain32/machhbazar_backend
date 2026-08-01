import { Role } from "./auth.constants";
import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { authController } from "./auth.controller";
import { validate } from "../../shared/middlewares/validate.middleware";
import {
  changePasswordSchema,
  emailOnlySchema,
  emailOtpSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.validation";
import { authLimiter } from "../../config/rate-limit";
import { accountController } from "../account/account.controller";
import { profileUpdateSchema } from "../account/account.validation";

const router = Router();

router.post(
  "/register",
  authLimiter,
  validate(registerSchema),
  authController.registerUser,
);
router.post(
  "/login",
  authLimiter,
  validate(loginSchema),
  authController.loginUser,
);
const authenticatedRoles = Object.values(Role);

// Keep the auth-facing profile endpoints used by existing web clients while
// sharing the same controller and validation contract as the canonical /me API.
router.get(
  "/me",
  authorize(...authenticatedRoles),
  accountController.getMe,
);
router.patch(
  "/profile",
  authorize(...authenticatedRoles),
  validate(profileUpdateSchema),
  accountController.updateMe,
);
router.post("/refresh-token", authController.getNewToken);
router.post(
  "/change-password",
  authorize(...authenticatedRoles),
  validate(changePasswordSchema),
  authController.changePassword,
);
router.post(
  "/logout",
  authorize(...authenticatedRoles),
  authController.logoutUser,
);
router.post(
  "/verify-email",
  validate(emailOtpSchema),
  authController.verifyEmail,
);
router.post(
  "/forgot-password",
  authLimiter,
  validate(emailOnlySchema),
  authController.forgetPassword,
);
router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  authController.resetPassword,
);
router.post(
  "/resend-otp",
  authLimiter,
  validate(emailOnlySchema),
  authController.resendOTP,
);
router.get("/login/:provider", authController.socialLogin);
router.get("/:provider/success", authController.socialLoginSuccess);
router.get("/oauth/error", authController.handleOAuthError);
export const authRoutes = router;
