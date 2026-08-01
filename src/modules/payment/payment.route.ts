import { Router } from "express";
import { validate } from "../../shared/middlewares/validate.middleware";
import { paymentController } from "./payment.controller";
import { mockWebhookSchema } from "./payment.validation";
export const paymentWebhookRoutes = Router();

paymentWebhookRoutes.post("/mock", validate(mockWebhookSchema), paymentController.mockWebhook);
