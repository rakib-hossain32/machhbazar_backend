import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { Role } from "../auth/auth.constants";
import { accountController } from "./account.controller";
import {
  addressSchema,
  addressUpdateSchema,
  profileUpdateSchema,
} from "./account.validation";

export const accountRoutes = Router();

accountRoutes.use(authorize(Role.CUSTOMER, Role.SELLER, Role.ADMIN));
accountRoutes.get("/", accountController.getMe);
accountRoutes.patch(
  "/",
  validate(profileUpdateSchema),
  accountController.updateMe,
);
accountRoutes.get("/addresses", accountController.getAddresses);
accountRoutes.post(
  "/addresses",
  validate(addressSchema),
  accountController.createAddress,
);
accountRoutes.patch(
  "/addresses/:id",
  validate(addressUpdateSchema),
  accountController.updateAddress,
);
accountRoutes.delete("/addresses/:id", accountController.archiveAddress);
