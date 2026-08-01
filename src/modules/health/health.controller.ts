import { Request, Response } from "express";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import mongoose from "mongoose";

const health = catchAsync(async (_req: Request, res: Response) => {
  const databaseHealthy = mongoose.connection.readyState === 1;
  sendResponse(res, {
    status: databaseHealthy ? 200 : 503,
    success: databaseHealthy,
    message: databaseHealthy ? "Service is healthy" : "Service is unavailable",
    data: {
      timestamp: new Date().toISOString(),
      version: "1.0.0",
      uptimeSeconds: Math.floor(process.uptime()),
      services: { api: "up", database: databaseHealthy ? "up" : "down" },
    },
  });
});

export const healthController = {
  health,
};
