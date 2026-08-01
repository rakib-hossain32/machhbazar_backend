import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { Role } from "../auth/auth.constants";
import { weightApprovalSchema } from "../checkout/checkout.validation";
import { fulfillmentController } from "./fulfillment.controller";
export const weightApprovalRoutes = Router();

weightApprovalRoutes.post(
  "/:id/weight-approval",
  authorize(Role.CUSTOMER),
  validate(weightApprovalSchema),
  fulfillmentController.weightApproval,
);
