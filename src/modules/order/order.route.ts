import { Router } from "express";
import { z } from "zod";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { Role } from "../auth/auth.constants";
import { orderController } from "./order.controller";
export const orderRoutes = Router();

orderRoutes.use(authorize(Role.CUSTOMER));
orderRoutes.get("/", orderController.getOrders);
orderRoutes.get("/:orderNo", orderController.getOrder);
orderRoutes.post("/:orderNo/cancel", validate(z.object({ reason: z.string().trim().min(3).max(500) })), orderController.cancelOrder);
orderRoutes.get("/:orderNo/invoice", orderController.getInvoice);
