import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { Role } from "../auth/auth.constants";
import { checkoutController } from "./checkout.controller";
import { checkoutSchema } from "./checkout.validation";
import { checkoutLimiter } from "../../config/rate-limit";
export const checkoutRoutes = Router();

checkoutRoutes.use(authorize(Role.CUSTOMER));
checkoutRoutes.post("/quote", checkoutLimiter, validate(checkoutSchema), checkoutController.quote);
checkoutRoutes.post("/place-order", checkoutLimiter, validate(checkoutSchema), checkoutController.placeOrder);
