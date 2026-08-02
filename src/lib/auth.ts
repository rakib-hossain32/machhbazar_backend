import { betterAuth } from "better-auth";
import { bearer, emailOTP } from "better-auth/plugins";

import { envVars } from "../config/env";
import {
  EMAIL_OTP_EXPIRES_IN_SECONDS,
  Role,
  UserStatus,
} from "../modules/auth/auth.constants";
import { sendEmail } from "../shared/utils/email";
import { getMongoClient, getMongoDb, mongoose } from "../database/mongoose";
import { mongodbAdapter } from "better-auth/adapters/mongodb";

const SESSION_COOKIE_CACHE_MAX_AGE_SECONDS = 5 * 60;

await mongoose();
const client = getMongoClient();
const db = getMongoDb();
const usersCollection = db.collection("user");

export const auth = betterAuth({

  database: mongodbAdapter(db, { client, transaction: false }),
  baseURL: envVars.BETTER_AUTH_URL,
  secret: envVars.BETTER_AUTH_SECRET,
  trustedOrigins: [
    envVars.APP_URL!,
    envVars.FRONTEND_URL!,
     envVars.BETTER_AUTH_URL!,
    "http://localhost:3000",
  ],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
  },
  socialProviders: {
    google: {
      clientId: envVars.GOOGLE_CLIENT_ID as string,
      clientSecret: envVars.GOOGLE_CLIENT_SECRET as string,
      accessType: "offline",
      prompt: "select_account consent",
      mapProfileToUser: () => {
        return {
          role: Role.CUSTOMER,
          status: UserStatus.ACTIVE,
          needPasswordChange: false,
          emailVerified: true,
          isDeleted: false,
          deletedAt: null,
        };
      },
    },
  },
  account: {
    encryptOAuthTokens: true,
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: Role.CUSTOMER,
      },
      status: {
        type: "string",
        required: true,
        defaultValue: UserStatus.ACTIVE,
      },
      needPasswordChange: {
        type: "boolean",
        required: true,
        defaultValue: false,
      },
      isDeleted: {
        type: "boolean",
        required: true,
        defaultValue: false,
      },
      deletedAt: {
        type: "date",
        required: false,
        defaultValue: null,
      },
    },
  },
  plugins: [
    bearer(),
    emailOTP({
      overrideDefaultEmailVerification: true,
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "email-verification") {
          
                    const user = await usersCollection.findOne({ email });
          

          if (!user) {
            console.error(
              `User with email ${email} not found. Cannot send verification OTP.`,
            );
            return;
          }

          if (user && !user.emailVerified) {
            await sendEmail({
              to: email,
              subject: "Verify your email",
              templateName: "otp",
              templateData: {
                userName: user.name,
                appName: envVars.APP_NAME as string,
                otp,
              },
            });
          }
        } else if (type === "forget-password") {
          
                    const user = await usersCollection.findOne({ email });
          

          if (user) {
            await sendEmail({
              to: email,
              subject: "Password Reset OTP",
              templateName: "otp",
              templateData: {
                userName: user.name,
                appName: envVars.APP_NAME as string,
                otp,
              },
            });
          }
        }
      },
      expiresIn: EMAIL_OTP_EXPIRES_IN_SECONDS,
      otpLength: 6,
    }),
  ],
  session: {
    expiresIn: envVars.BETTER_AUTH_SESSION_TOKEN_EXPIRES_IN,
    updateAge: envVars.BETTER_AUTH_SESSION_TOKEN_UPDATE_AGE,
    cookieCache: {
      enabled: true,
      // Keep cached session data short-lived so role/status changes propagate quickly.
      maxAge: SESSION_COOKIE_CACHE_MAX_AGE_SECONDS,
    },
  },
  redirectURLs: {
    signIn: envVars.GOOGLE_CALLBACK_URL,
  },
  advanced: {
    useSecureCookies: envVars.NODE_ENV === "production",
    crossSubDomainCookies: envVars.COOKIE_DOMAIN
      ? {
          enabled: true,
          domain: envVars.COOKIE_DOMAIN,
        }
      : undefined,
    cookies: {
      state: {
        attributes: {
          sameSite: envVars.NODE_ENV === "production" ? "none" : "lax",
          secure: envVars.NODE_ENV === "production",
          httpOnly: true,
          path: "/",
        },
      },
      sessionToken: {
        attributes: {
          sameSite: envVars.NODE_ENV === "production" ? "none" : "lax",
          secure: envVars.NODE_ENV === "production",
          httpOnly: true,
          path: "/",
        },
      },
    },
  },
});
