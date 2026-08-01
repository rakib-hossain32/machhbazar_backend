import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { Role } from "../auth/auth.constants";
import { trustController } from "./trust.controller";
import { disputeResponseSchema, disputeSchema, reviewSchema, reviewUpdateSchema } from "./trust.validation";

export const reviewRoutes = Router();

reviewRoutes.post("/", authorize(Role.CUSTOMER), validate(reviewSchema), trustController.createReview);
reviewRoutes.patch("/:id", authorize(Role.CUSTOMER), validate(reviewUpdateSchema), trustController.updateReview);

export const disputeRoutes = Router();
disputeRoutes.get("/", authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN), trustController.getDisputes);
disputeRoutes.post("/", authorize(Role.CUSTOMER), validate(disputeSchema), trustController.createDispute);
disputeRoutes.get("/:disputeNo", authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN), trustController.getDispute);
disputeRoutes.post("/:id/respond", authorize(Role.SELLER), validate(disputeResponseSchema), trustController.respond);

export const refundRoutes = Router();
refundRoutes.get("/", authorize(Role.CUSTOMER), trustController.getRefunds);
