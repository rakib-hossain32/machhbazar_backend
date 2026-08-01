export const Role = {
  CUSTOMER: "CUSTOMER",
  SELLER: "SELLER",
  ADMIN: "ADMIN",
} as const;

export const UserStatus = {
  ACTIVE: "ACTIVE",
  PENDING_VERIFICATION: "PENDING_VERIFICATION",
  SUSPENDED: "SUSPENDED",
  BLOCKED: "BLOCKED",
  DELETED: "DELETED",
} as const;

export const EMAIL_OTP_EXPIRES_IN_SECONDS = 5 * 60;
export const EMAIL_OTP_RESEND_COOLDOWN_SECONDS = 60;

export type RoleValue = (typeof Role)[keyof typeof Role];
export type UserStatusValue = (typeof UserStatus)[keyof typeof UserStatus];
