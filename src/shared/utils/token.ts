import { Response } from "express";
import { JwtPayload, SignOptions } from "jsonwebtoken";
import { envVars } from "../../config/env";
import { cookieUtils } from "./cookie";
import { jwtUtils } from "./jwt";

const authCookieOptions = () => ({
    httpOnly: true,
    secure: envVars.NODE_ENV === "production",
    sameSite: "lax" as const,
    domain: envVars.COOKIE_DOMAIN,
    path: "/",
});

const getJwtMaxAgeMs = (token: string, fallbackMs: number) => {
    const payload = jwtUtils.decodeToken(token);
    const expiresAt = typeof payload?.exp === "number" ? payload.exp * 1000 : 0;
    const remainingMs = expiresAt - Date.now();

    return remainingMs > 0 ? remainingMs : fallbackMs;
};

//Creating access token
const getAccessToken = (payload: JwtPayload) => {
    const accessToken = jwtUtils.createToken(
        payload,
        envVars.ACCESS_TOKEN_SECRET,
        { expiresIn: envVars.ACCESS_TOKEN_EXPIRES_IN } as SignOptions
    );

    return accessToken;
}

const getRefreshToken = (payload: JwtPayload) => {
    const refreshToken = jwtUtils.createToken(
        payload,
        envVars.REFRESH_TOKEN_SECRET,
        { expiresIn: envVars.REFRESH_TOKEN_EXPIRES_IN } as SignOptions
    );
    return refreshToken;
}

const setAccessTokenCookie = (res: Response, token: string) => {
    cookieUtils.setCookie(res, 'accessToken', token, {
        ...authCookieOptions(),
        maxAge: getJwtMaxAgeMs(token, 15 * 60 * 1000),
    });
}

const setRefreshTokenCookie = (res: Response, token: string) => {
    cookieUtils.setCookie(res, 'refreshToken', token, {
        ...authCookieOptions(),
        maxAge: getJwtMaxAgeMs(token, 7 * 24 * 60 * 60 * 1000),
    });
}

const setBetterAuthSessionCookie = (res: Response, token: string) => {
    cookieUtils.setCookie(res, "better-auth.session_token", token, {
        ...authCookieOptions(),
        maxAge: envVars.BETTER_AUTH_SESSION_TOKEN_EXPIRES_IN * 1000,
    });
}

const clearAuthCookies = (res: Response) => {
    const options = authCookieOptions();

    cookieUtils.clearCookie(res, "accessToken", options);
    cookieUtils.clearCookie(res, "refreshToken", options);
    cookieUtils.clearCookie(res, "better-auth.session_token", options);
    cookieUtils.clearCookie(res, "__Secure-better-auth.session_token", options);
    cookieUtils.clearCookie(res, "better-auth.session_data", options);
    cookieUtils.clearCookie(res, "__Secure-better-auth.session_data", options);
};

export const tokenUtils = {
    getAccessToken,
    getRefreshToken,
    setAccessTokenCookie,
    setRefreshTokenCookie,
    setBetterAuthSessionCookie,
    clearAuthCookies,
}
