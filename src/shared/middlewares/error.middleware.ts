import { ErrorRequestHandler } from "express";
import status from "http-status";
import { envVars } from "../../config/env";
import { AppError } from "../errors/app-error";

type ErrorSource = {
  path: string;
  message: string;
};

type ErrorResponse = {
  success: false;
  message: string;
  error: { code: string; details?: unknown };
  requestId?: string;
  stack?: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
};

const toErrorSource = (value: unknown): ErrorSource | null => {
  if (!isRecord(value)) return null;

  const message = typeof value.message === "string" ? value.message : "Unknown error";
  const path =
    typeof value.path === "string"
      ? value.path
      : typeof value.field === "string"
        ? value.field
        : "";

  return { path, message };
};

const getStatusCode = (value: unknown): number | null => {
  if (!isRecord(value)) return null;

  const statusCodeCandidate =
    typeof value.statusCode === "number"
      ? value.statusCode
      : typeof value.status === "number"
        ? value.status
        : null;

  if (
    typeof statusCodeCandidate === "number" &&
    Number.isInteger(statusCodeCandidate) &&
    statusCodeCandidate >= 400 &&
    statusCodeCandidate <= 599
  ) {
    return statusCodeCandidate;
  }

  return null;
};

const isJsonParseError = (value: unknown): value is SyntaxError => {
  if (!(value instanceof SyntaxError)) return false;
  if (!isRecord(value)) return false;

  return "body" in value;
};

const isZodLikeError = (
  value: unknown,
): value is {
  issues: Array<{ path: Array<string | number>; message: string }>;
  stack?: string;
} => {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.issues)) return false;

  return value.issues.every((issue) => {
    if (!isRecord(issue)) return false;
    if (!Array.isArray(issue.path)) return false;
    if (typeof issue.message !== "string") return false;

    return issue.path.every(
      (segment) => typeof segment === "string" || typeof segment === "number",
    );
  });
};

const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  void _next;
  const isDevelopment = envVars.NODE_ENV === "development";

  if (isDevelopment) {
    console.error("Global Error Handler:", err);
  }

  let errorSources: ErrorSource[] = [];
  let statusCode: number = status.INTERNAL_SERVER_ERROR;
  let message = "Internal Server Error";
  let stack: string | undefined;
  let code = "INTERNAL_ERROR";
  let details: unknown;

  if (isZodLikeError(err)) {
    statusCode = status.BAD_REQUEST;
    message = "Validation Error";
    code = "VALIDATION_ERROR";
    errorSources = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    stack = err.stack;
  } else if (isRecord(err) && err.code === 11000) {
    statusCode = status.CONFLICT;
    message = "A record with the same unique value already exists";
    code = "DUPLICATE_REQUEST";
    errorSources = [{ path: "", message }];
  } else if (isRecord(err) && err.name === "ValidationError" && isRecord(err.errors)) {
    statusCode = status.BAD_REQUEST;
    message = "Validation Error";
    code = "VALIDATION_ERROR";
    errorSources = Object.entries(err.errors).map(([path, value]) => ({ path, message: isRecord(value) && typeof value.message === "string" ? value.message : "Invalid value" }));
  } else if (isRecord(err) && err.name === "CastError") {
    statusCode = status.BAD_REQUEST;
    message = "Invalid identifier or value";
    code = "VALIDATION_ERROR";
    errorSources = [{ path: typeof err.path === "string" ? err.path : "", message }];
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
    details = err.details;
    stack = err.stack;
    errorSources = [{ path: "", message: err.message }];
  } else if (isJsonParseError(err)) {
    statusCode = status.BAD_REQUEST;
    message = "Invalid JSON payload";
    stack = err.stack;
    errorSources = [{ path: "body", message }];
  } else if (err instanceof Error) {
    statusCode = getStatusCode(err) ?? status.INTERNAL_SERVER_ERROR;
    message = err.message || message;
    stack = err.stack;
    errorSources = [{ path: "", message }];
  } else if (isRecord(err)) {
    statusCode = getStatusCode(err) ?? status.INTERNAL_SERVER_ERROR;

    if (typeof err.message === "string" && err.message.length > 0) {
      message = err.message;
    }

    const sources: ErrorSource[] = [];
    if (Array.isArray(err.errorSources)) {
      err.errorSources.forEach((source) => {
        const normalized = toErrorSource(source);
        if (normalized) {
          sources.push(normalized);
        }
      });
    }

    if (Array.isArray(err.errors)) {
      err.errors.forEach((source) => {
        const normalized = toErrorSource(source);
        if (normalized) {
          sources.push(normalized);
        }
      });
    }

    errorSources = sources.length > 0 ? sources : [{ path: "", message: String(message) }];
  }

  const errorResponse: ErrorResponse = {
    success: false,
    message,
    error: { code, details: details ?? errorSources },
    requestId: req.requestId,
    stack: isDevelopment ? stack : undefined,
  };

  res.status(statusCode).json(errorResponse);
};

export const globalErrorHandler = errorHandler;
