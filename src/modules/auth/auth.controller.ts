import { Request, Response } from "express";
import status from "http-status";
import { envVars } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { tokenUtils } from "../../shared/utils/token";
import { getRequestAuthHeaders, getRequestSession } from "./auth-session";
import { authService } from "./auth.service";
import type { NeedsVerification, SocialProvider } from "./auth.type";

const getSocialAuthPayload = (
  provider: SocialProvider,
  redirectPath: string,
) => {
  const callbackUrl = new URL(envVars.GOOGLE_CALLBACK_URL);
  callbackUrl.searchParams.set("redirect", redirectPath);

  const callbackURL = callbackUrl.toString();
  const signInEndpoint = `/api/auth/sign-in/social`;

  return {
    provider,
    callbackURL,
    signInEndpoint,
  };
};

const registerUser = catchAsync(async (req: Request, res: Response) => {
  const payload = req.body;

  const result = await authService.registerUser(payload);

  const { accessToken, refreshToken, token, ...rest } = result;

  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, refreshToken);
  tokenUtils.setBetterAuthSessionCookie(res, token as string);

  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "User registered successfully",
    data: {
      token,
      accessToken,
      refreshToken,
      ...rest,
    },
  });
});

const loginUser = catchAsync(async (req: Request, res: Response) => {
  const payload = req.body;
  const result = await authService.loginUser(payload);
  if ((result as NeedsVerification)?.needsVerification) {
    const n = result as NeedsVerification;
    return sendResponse(res, {
      status: status.FORBIDDEN,
      success: false,
      message: "Email not verified",
      data: { email: n.email },
    });
  }

  const { accessToken, refreshToken, token, ...rest } =
    result as unknown as Record<string, unknown>;

  if (typeof token !== "string") {
    throw new AppError(
      status.INTERNAL_SERVER_ERROR,
      "Session token is missing",
    );
  }

  if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
    throw new AppError(status.INTERNAL_SERVER_ERROR, "Auth tokens are missing");
  }

  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, refreshToken);
  tokenUtils.setBetterAuthSessionCookie(res, token);

  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "User logged in successfully",
    data: {
      token,
      accessToken,
      refreshToken,
      ...rest,
    },
  });
});

const getNewToken = catchAsync(
    async (req: Request, res: Response) => {
        const refreshToken = req.cookies.refreshToken;
        if (!refreshToken) {
            throw new AppError(status.UNAUTHORIZED, "Refresh token is missing");
        }
        const result = await authService.getNewToken(
          refreshToken,
          getRequestAuthHeaders(req),
        );

        const { accessToken, refreshToken: newRefreshToken } = result;

        tokenUtils.setAccessTokenCookie(res, accessToken);
        tokenUtils.setRefreshTokenCookie(res, newRefreshToken);

        sendResponse(res, {
          status: status.OK,
          success: true,
          message: "New tokens generated successfully",
          data: {
            accessToken,
            refreshToken: newRefreshToken,
          },
        });
    }
)

const changePassword = catchAsync(
    async (req: Request, res: Response) => {
        const payload = req.body;
        const result = await authService.changePassword(
          payload,
          getRequestAuthHeaders(req),
        );

        const { accessToken, refreshToken, token } = result;

        tokenUtils.setAccessTokenCookie(res, accessToken);
        tokenUtils.setRefreshTokenCookie(res, refreshToken);
        tokenUtils.setBetterAuthSessionCookie(res, token as string);

        sendResponse(res, {
          status: status.OK,
          success: true,
          message: "Password changed successfully",
          data: result,
        });
    }
)

const logoutUser = catchAsync(
    async (req: Request, res: Response) => {
        const result = await authService.logoutUser(getRequestAuthHeaders(req));
        tokenUtils.clearAuthCookies(res);

        sendResponse(res, {
          status: status.OK,
          success: true,
          message: "User logged out successfully",
          data: result,
        });
    }
)

const verifyEmail = catchAsync(
    async (req: Request, res: Response) => {
        const { email, otp } = req.body;
        await authService.verifyEmail(email, otp);

        sendResponse(res, {
          status: status.OK,
          success: true,
          message: "Email verified successfully",
        });
    }
)

const resendOTP = catchAsync(async (req: Request, res: Response) => {
  const { email } = req.body;
  await authService.resendOTP(email);

  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Verification OTP resent successfully",
  });
});

const forgetPassword = catchAsync(
    async (req: Request, res: Response) => {
        const { email } = req.body;
        await authService.forgetPassword(email);

        sendResponse(res, {
          status: status.OK,
          success: true,
          message: "Password reset OTP sent to email successfully",
        });
    }
)

const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const { email, otp, newPassword } = req.body;
  await authService.resetPassword(email, otp, newPassword);

  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Password reset successfully",
  });
});

const SUPPORTED_PROVIDERS: SocialProvider[] = ["google"];

const socialLogin = catchAsync((req: Request, res: Response) => {
  const provider = req.params.provider as SocialProvider;
  const redirectPath = (req.query.redirect as string) || "/dashboard";

  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    throw new AppError(
      status.BAD_REQUEST,
      `Unsupported social provider: ${provider}`,
    );
  }

  const payload = getSocialAuthPayload(provider, redirectPath);

  return sendResponse(res, {
    status: status.OK,
    success: true,
    message: `${provider} login payload generated successfully`,
    data: payload,
  });
});

const socialLoginSuccess = catchAsync(async (req: Request, res: Response) => {
  const redirectPath = (req.query.redirect as string) || "/dashboard";
  const frontendUrl = new URL(envVars.FRONTEND_URL);
  const requestedRedirectUrl = new URL(redirectPath, frontendUrl);
  const finalRedirectUrl =
    requestedRedirectUrl.origin === frontendUrl.origin
      ? requestedRedirectUrl
      : new URL("/dashboard", frontendUrl);

  const session = await getRequestSession(req);

  if (!session?.user) {
    return res.redirect(`${envVars.FRONTEND_URL}/login?error=oauth_failed`);
  }

  let accessToken: string;
  let refreshToken: string;

  try {
    const result = await authService.socialLoginSuccess(session);
    accessToken = result.accessToken;
    refreshToken = result.refreshToken;
  } catch (error) {
    const message =
      error instanceof AppError
        ? encodeURIComponent(error?.message)
        : "oauth_failed";
    return res.redirect(`${envVars.FRONTEND_URL}/login?error=${message}`);
  }

  tokenUtils.setAccessTokenCookie(res, accessToken);
  tokenUtils.setRefreshTokenCookie(res, refreshToken);

  res.redirect(finalRedirectUrl.toString());
});

const handleOAuthError = catchAsync((req: Request, res: Response) => {
    const error = req.query.error as string || "oauth_failed";
    res.redirect(`${envVars.FRONTEND_URL}/login?error=${error}`);
})

export const authController = {
  registerUser,
  loginUser,
  getNewToken,
  changePassword,
  logoutUser,
  verifyEmail,
  resendOTP,
  forgetPassword,
  resetPassword,
  socialLogin,
  socialLoginSuccess,
  handleOAuthError,
};
