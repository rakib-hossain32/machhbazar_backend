import status from "http-status";
import { JwtPayload } from "jsonwebtoken";
import { envVars } from "../../config/env";

import { Types } from "mongoose";
import { getAuthCollections } from "./auth.helper";
import { auth } from "../../lib/auth";
import { AppError } from "../../shared/errors/app-error";
import { jwtUtils } from "../../shared/utils/jwt";
import { tokenUtils } from "../../shared/utils/token";
import {
  IChangePasswordPayload,
  ILoginUserPayload,
  IRegisterUserPayload,
  ISocialLoginSession,
  type NeedsVerification,
} from "./auth.type";
import {
  EMAIL_OTP_EXPIRES_IN_SECONDS,
  EMAIL_OTP_RESEND_COOLDOWN_SECONDS,
} from "./auth.constants";

const registerUser = async (payload: IRegisterUserPayload) => {
    const { name, email, password } = payload;

    if (email) {
      
            const { users } = await getAuthCollections();
      const existingUser = await users.findOne({ email });
      

      if (existingUser) {
        throw new AppError(status.CONFLICT, "Email already exists");
      }
    }

    const data = await auth.api.signUpEmail({
      body: {
        name,
        email,
        password,
      },
    });

    if (!data.user) {
      throw new AppError(status.BAD_REQUEST, "Failed to register user");
    }

    try {
      const accessToken = tokenUtils.getAccessToken({
        userId: data.user.id,
        role: data.user.role,
        name: data.user.name,
        email: data.user.email,
        status: data.user.status,
        isDeleted: data.user.isDeleted,
        emailVerified: data.user.emailVerified,
      });

      const refreshToken = tokenUtils.getRefreshToken({
        userId: data.user.id,
        role: data.user.role,
        name: data.user.name,
        email: data.user.email,
        status: data.user.status,
        isDeleted: data.user.isDeleted,
        emailVerified: data.user.emailVerified,
      });

      return {
        ...data,
        accessToken,
        refreshToken,
        user: data.user,
      };
    } catch (error) {
      
            const { users: rollbackUsers } = await getAuthCollections();
      await rollbackUsers.deleteOne({ _id: new Types.ObjectId(data.user.id) });
      
      throw error;
    }

}

const loginUser = async (payload: ILoginUserPayload) => {
    const { email, password } = payload;

    let data;
    try {
      data = await auth.api.signInEmail({
        body: {
          email,
          password,
        },
      });
    } catch (err: unknown) {
      let msg = "";
      if (err instanceof Error) msg = err.message;
      else if (err && typeof err === "object") {
        try {
          msg = JSON.stringify(err);
        } catch {
          msg = String(err);
        }
      } else {
        msg = String(err);
      }

      if (
        msg.includes("Email not verified") ||
        msg.toLowerCase().includes("email not verified")
      ) {
        const needsVerification = { needsVerification: true, email };
        return needsVerification as NeedsVerification;
      }
      throw err;
    }

    if (data.user.status === "BLOCKED") {
      throw new AppError(status.FORBIDDEN, "User is blocked");
    }

    if (data.user.isDeleted || data.user.status === "DELETED") {
      throw new AppError(status.NOT_FOUND, "User is deleted");
    }

    const accessToken = tokenUtils.getAccessToken({
        userId: data.user.id,
        role: data.user.role,
        name: data.user.name,
        email: data.user.email,
        status: data.user.status,
        isDeleted: data.user.isDeleted,
        emailVerified: data.user.emailVerified,
    });

    const refreshToken = tokenUtils.getRefreshToken({
        userId: data.user.id,
        role: data.user.role,
        name: data.user.name,
        email: data.user.email,
        status: data.user.status,
        isDeleted: data.user.isDeleted,
        emailVerified: data.user.emailVerified,
    });

    return {
      ...data,
      accessToken,
      refreshToken,
    };
}

const resendOTP = async (email: string) => {
  const normalizedEmail = email.trim().toLowerCase();
  const { users, verifications } = await getAuthCollections();
  const isUserExist = await users.findOne({ email: normalizedEmail });

  if (!isUserExist) {
    throw new AppError(status.NOT_FOUND, "User not found");
  }

  if (isUserExist.emailVerified) {
    throw new AppError(status.BAD_REQUEST, "Email already verified");
  }

  const resendAvailableBeforeExpirySeconds =
    EMAIL_OTP_EXPIRES_IN_SECONDS - EMAIL_OTP_RESEND_COOLDOWN_SECONDS;
  const activeCooldown = await verifications.findOne({
    identifier: `email-verification-otp-${normalizedEmail}`,
    expiresAt: {
      $gt: new Date(Date.now() + resendAvailableBeforeExpirySeconds * 1000),
    },
  });

  if (activeCooldown) {
    throw new AppError(
      status.TOO_MANY_REQUESTS,
      `Please wait ${EMAIL_OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another OTP`,
      "RATE_LIMITED",
    );
  }

  try {
    await auth.api.sendVerificationOTP({
      body: {
        email: normalizedEmail,
        type: "email-verification",
      },
    });
  } catch (error) {
    const resendError = new AppError(
      status.INTERNAL_SERVER_ERROR,
      "Failed to resend verification OTP",
    );

    Object.defineProperty(resendError, "cause", {
      value: error,
      configurable: true,
    });

    throw resendError;
  }
};

const getNewToken = async (refreshToken: string, headers: Headers) => {
    const session = await auth.api.getSession({
        headers,
        query: { disableCookieCache: true },
    });

    if (!session?.user?.id || !Types.ObjectId.isValid(session.user.id)) {
        throw new AppError(status.UNAUTHORIZED, "Invalid session token");
    }

    const verifiedRefreshToken = jwtUtils.verifyToken(refreshToken, envVars.REFRESH_TOKEN_SECRET)

    if(!verifiedRefreshToken.success && verifiedRefreshToken.error){
        throw new AppError(status.UNAUTHORIZED, "Invalid refresh token");
    }

    const data = verifiedRefreshToken.data as JwtPayload;
    const refreshTokenUserId = String(data.userId || data.id || "");

    if (refreshTokenUserId !== session.user.id) {
        throw new AppError(status.UNAUTHORIZED, "Session and refresh token do not match");
    }

    const { users } = await getAuthCollections();
    const user = await users.findOne({ _id: new Types.ObjectId(session.user.id) });

    if (!user || user.isDeleted || ["BLOCKED", "SUSPENDED", "DELETED"].includes(user.status ?? "")) {
        throw new AppError(status.UNAUTHORIZED, "Account is not active");
    }

    const userId = String(user._id);

    const newAccessToken = tokenUtils.getAccessToken({
        userId,
        role: user.role,
        name: user.name,
        email: user.email,
        status: user.status,
        isDeleted: user.isDeleted,
        emailVerified: user.emailVerified,
    });

    const newRefreshToken = tokenUtils.getRefreshToken({
        userId,
        role: user.role,
        name: user.name,
        email: user.email,
        status: user.status,
        isDeleted: user.isDeleted,
        emailVerified: user.emailVerified,
    });

    return {
        accessToken : newAccessToken,
        refreshToken : newRefreshToken,
    };
}

const changePassword = async (payload: IChangePasswordPayload, headers: Headers) =>{
    const session = await auth.api.getSession({
        headers,
        query: { disableCookieCache: true },
    })

    if(!session){
        throw new AppError(status.UNAUTHORIZED, "Invalid session token");
    }

    const {currentPassword, newPassword} = payload;

    const result = await auth.api.changePassword({
        body :{
            currentPassword,
            newPassword,
            revokeOtherSessions: true,
        },
        headers,
    })

    if(session.user.needPasswordChange){
      
            const { users } = await getAuthCollections();
      await users.updateOne(
        { _id: new Types.ObjectId(session.user.id) },
        { $set: { needPasswordChange: false } }
      );
      
    }

    const accessToken = tokenUtils.getAccessToken({
        userId: session.user.id,
        role: session.user.role,
        name: session.user.name,
        email: session.user.email,
        status: session.user.status,
        isDeleted: session.user.isDeleted,
        emailVerified: session.user.emailVerified,
    });

    const refreshToken = tokenUtils.getRefreshToken({
        userId: session.user.id,
        role: session.user.role,
        name: session.user.name,
        email: session.user.email,
        status: session.user.status,
        isDeleted: session.user.isDeleted,
        emailVerified: session.user.emailVerified,
    });
    

    return {
        ...result,
        accessToken,
        refreshToken,
    }
}

const logoutUser = async (headers: Headers) => {
    const result = await auth.api.signOut({
        headers,
    })

    return result;
}

const verifyEmail = async (email : string, otp : string) => {

    const result = await auth.api.verifyEmailOTP({
        body:{
            email,
            otp,
        }
    })

    if(result.status && !result.user.emailVerified){
      
            const { users } = await getAuthCollections();
      await users.updateOne(
        { email },
        { $set: { emailVerified: true } }
      );
      
    }
}

const forgetPassword = async (email : string) => {
  
    const { users } = await getAuthCollections();
  const isUserExist = await users.findOne({ email });
  

    if(!isUserExist){
        throw new AppError(status.NOT_FOUND, "User not found");
    }

    if(!isUserExist.emailVerified){
        throw new AppError(status.BAD_REQUEST, "Email not verified");
    }

    if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
      throw new AppError(status.NOT_FOUND, "User not found");
    }

    await auth.api.requestPasswordResetEmailOTP({
        body:{
            email,
        }
    })
}

const resetPassword = async (email : string, otp : string, newPassword : string) => {
  
    const { users, sessions } = await getAuthCollections();
  const isUserExist = await users.findOne({ email });
  

    if (!isUserExist) {
        throw new AppError(status.NOT_FOUND, "User not found");
    }

    if (!isUserExist.emailVerified) {
        throw new AppError(status.BAD_REQUEST, "Email not verified");
    }

    if (isUserExist.isDeleted || isUserExist.status === "DELETED") {
      throw new AppError(status.NOT_FOUND, "User not found");
    }

    await auth.api.resetPasswordEmailOTP({
        body:{
            email,
            otp,
            password : newPassword,
        }
    })

    if (isUserExist.needPasswordChange) {
      
            await users.updateOne(
        { email },
        { $set: { needPasswordChange: false } }
      );
      
    }

    
        await sessions.deleteMany({ userId: String(isUserExist._id) });
    
}

const socialLoginSuccess = async (session: ISocialLoginSession) => {
  
    const { users } = await getAuthCollections();
  const user = await users.findOne({ _id: new Types.ObjectId(session.user.id) });
  

  if (!user) {
    throw new AppError(
      status.NOT_FOUND,
      "User not found after social login. Please try again.",
    );
  }

  if (user.status === "BLOCKED") {
    throw new AppError(status.FORBIDDEN, "Your account has been blocked.");
  }

  if (user.isDeleted || user.status === "DELETED") {
    throw new AppError(status.FORBIDDEN, "Your account has been deleted.");
  }

  const accessToken = tokenUtils.getAccessToken({
    userId: String(user._id),
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
    isDeleted: user.isDeleted,
    emailVerified: user.emailVerified,
  });

  const refreshToken = tokenUtils.getRefreshToken({
    userId: String(user._id),
    role: user.role,
    name: user.name,
    email: user.email,
    status: user.status,
    isDeleted: user.isDeleted,
    emailVerified: user.emailVerified,
  });

  return { accessToken, refreshToken };
};

const googleLoginSuccess = async (session: ISocialLoginSession) => {
  return socialLoginSuccess(session);
};

export const authService = {
  registerUser,
  loginUser,
  getNewToken,
  changePassword,
  logoutUser,
  verifyEmail,
  resendOTP,
  forgetPassword,
  resetPassword,
  socialLoginSuccess,
  googleLoginSuccess,
};
