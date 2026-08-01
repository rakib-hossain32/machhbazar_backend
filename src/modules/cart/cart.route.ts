import { Router } from "express";
import { optionalCustomer } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { cartController } from "./cart.controller";
import { addCartItemSchema, updateCartItemSchema } from "./cart.validation";

export const cartRoutes = Router();

cartRoutes.use(optionalCustomer);
cartRoutes.get("/", cartController.getCart);
cartRoutes.post("/items", validate(addCartItemSchema), cartController.addItem);
cartRoutes.patch(
  "/items/:itemKey",
  validate(updateCartItemSchema),
  cartController.updateItem,
);
cartRoutes.delete("/items/:itemKey", cartController.removeItem);
cartRoutes.delete("/", cartController.clearCart);
