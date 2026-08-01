import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

type RequestSource = "body" | "params" | "query";

export const validate = (schema: ZodType, source: RequestSource = "body") =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      (req[source] as unknown) = parsed;
      next();
    } catch (error) {
      next(error);
    }
  };
