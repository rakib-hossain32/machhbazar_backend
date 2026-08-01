import type { NextFunction, Request, Response } from "express";
import status from "http-status";
import { Types } from "mongoose";
import { envVars } from "../../config/env";
import { Role, UserStatus, type RoleValue } from "../../modules/auth/auth.constants";
import { getRequestSession } from "../../modules/auth/auth-session";
import { getAuthCollections } from "../../modules/auth/auth.helper";
import { ErrorCode } from "../constants/error-codes";
import { AppError } from "../errors/app-error";
import { cookieUtils } from "../utils/cookie";
import { jwtUtils } from "../utils/jwt";

const authenticate = async (req: Request, res: Response) => {
  const accessToken = cookieUtils.getCookie(req, "accessToken");
  if (!accessToken) throw new AppError(status.UNAUTHORIZED, "Authentication is required", ErrorCode.UNAUTHENTICATED);

  const verifiedToken = jwtUtils.verifyToken(accessToken, envVars.ACCESS_TOKEN_SECRET);
  if (!verifiedToken.success || !verifiedToken.data) throw new AppError(status.UNAUTHORIZED, "Invalid access token", ErrorCode.UNAUTHENTICATED);

  const session = await getRequestSession(req);
  if (!session?.user?.id || !Types.ObjectId.isValid(session.user.id)) throw new AppError(status.UNAUTHORIZED, "Session is invalid or expired", ErrorCode.UNAUTHENTICATED);

  const { users } = await getAuthCollections();
  const user = await users.findOne({ _id: new Types.ObjectId(session.user.id) });
  if (!user || user.isDeleted || [UserStatus.BLOCKED, UserStatus.SUSPENDED, UserStatus.DELETED].includes(user.status as never)) {
    throw new AppError(status.UNAUTHORIZED, "Account is not active", ErrorCode.UNAUTHENTICATED);
  }
  const tokenUserId = String(verifiedToken.data.userId || verifiedToken.data.id || "");
  if (tokenUserId !== session.user.id || tokenUserId !== String(user._id)) throw new AppError(status.UNAUTHORIZED, "Session and access token do not match", ErrorCode.UNAUTHENTICATED);

  if (session.session.expiresAt && session.session.createdAt) {
    const expiresAt = new Date(session.session.expiresAt);
    const createdAt = new Date(session.session.createdAt);
    const lifetime = expiresAt.getTime() - createdAt.getTime();
    const remaining = expiresAt.getTime() - Date.now();
    if (lifetime > 0 && remaining / lifetime < 0.2) {
      res.setHeader("X-Session-Refresh", "true");
      res.setHeader("X-Session-Expires-At", expiresAt.toISOString());
    }
  }

  req.user = { id: String(user._id), name: user.name, email: user.email, role: user.role as RoleValue };
  return req.user;
};

export const authorize = (...allowedRoles: RoleValue[]) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await authenticate(req, res);
      if (allowedRoles.length && !allowedRoles.includes(user.role as RoleValue)) throw new AppError(status.FORBIDDEN, "You do not have permission to access this resource", ErrorCode.FORBIDDEN);
      next();
    } catch (error) { next(error); }
  };

export const optionalCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const hasAuthCookie = Boolean(cookieUtils.getCookie(req, "accessToken") || cookieUtils.getCookie(req, "better-auth.session_token"));
  if (!hasAuthCookie) {
    req.user = { id: "", name: "Guest", email: "", role: Role.CUSTOMER };
    return next();
  }
  try {
    const user = await authenticate(req, res);
    if (user.role !== Role.CUSTOMER) throw new AppError(status.FORBIDDEN, "Customer access is required", ErrorCode.FORBIDDEN);
    next();
  } catch (error) { next(error); }
};
