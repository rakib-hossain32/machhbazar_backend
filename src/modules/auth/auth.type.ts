import type { RoleValue } from "./auth.constants";

export interface IRequestUser {
  id: string;
  role: RoleValue | string;
  email: string;
}

export interface ILoginUserPayload {
    email: string;
    password: string;
}

export interface IRegisterUserPayload {
    name: string;
    email: string;
    password: string;
}

export interface IChangePasswordPayload {
    currentPassword: string;
    newPassword: string;
}

export type NeedsVerification = {
  needsVerification: true;
  email: string;
};

export type SocialProvider =
  | "google"
  | "github"
  | "facebook"
  | "twitter"
  | "discord"
  | "linkedin"
  | "apple";

export type ISocialLoginSession = {
  user: { id: string };
};
