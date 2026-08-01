import { Router } from "express";
import { Role } from "../auth/auth.constants";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { catalogController } from "../catalog/catalog.controller";
import {
  adjustmentSchema,
  lotCreateSchema,
  lotUpdateSchema,
  productCreateSchema,
  productStatusSchema,
  productUpdateSchema,
  traceEventSchema,
} from "../catalog/catalog.validation";
import { sellerController } from "./seller.controller";
import {
  sellerApplicationSchema,
  sellerProfileUpdateSchema,
} from "./seller.validation";
import { fulfillmentController } from "../fulfillment/fulfillment.controller";
import {
  packedWeightSchema,
  rejectOrderSchema,
  sellerOrderStatusSchema,
} from "../fulfillment/fulfillment.validation";

export const sellerRoutes = Router();

sellerRoutes.post(
  "/application",
  authorize(Role.CUSTOMER),
  validate(sellerApplicationSchema),
  sellerController.apply,
);
sellerRoutes.post(
  "/application/submit",
  authorize(Role.CUSTOMER),
  sellerController.submit,
);
sellerRoutes.get(
  "/profile",
  authorize(Role.SELLER),
  sellerController.getProfile,
);
sellerRoutes.patch(
  "/profile",
  authorize(Role.SELLER),
  validate(sellerProfileUpdateSchema),
  sellerController.updateProfile,
);

sellerRoutes.get(
  "/products",
  authorize(Role.SELLER),
  catalogController.getOwnProducts,
);
sellerRoutes.post(
  "/products",
  authorize(Role.SELLER),
  validate(productCreateSchema),
  catalogController.createProduct,
);
sellerRoutes.patch(
  "/products/:id",
  authorize(Role.SELLER),
  validate(productUpdateSchema),
  catalogController.updateProduct,
);
sellerRoutes.post(
  "/products/:id/submit",
  authorize(Role.SELLER),
  catalogController.submitProduct,
);
sellerRoutes.post(
  "/products/:id/status",
  authorize(Role.SELLER),
  validate(productStatusSchema),
  catalogController.setProductStatus,
);

sellerRoutes.get("/lots", authorize(Role.SELLER), catalogController.getOwnLots);
sellerRoutes.post(
  "/lots",
  authorize(Role.SELLER),
  validate(lotCreateSchema),
  catalogController.createLot,
);
sellerRoutes.get("/lots/:id", authorize(Role.SELLER), catalogController.getLot);
sellerRoutes.patch(
  "/lots/:id",
  authorize(Role.SELLER),
  validate(lotUpdateSchema),
  catalogController.updateLot,
);
sellerRoutes.post(
  "/lots/:id/trace-events",
  authorize(Role.SELLER),
  validate(traceEventSchema),
  catalogController.appendTraceEvent,
);
sellerRoutes.post(
  "/lots/:id/adjustment",
  authorize(Role.SELLER),
  validate(adjustmentSchema),
  catalogController.adjustLot,
);
sellerRoutes.get(
  "/lots/:id/ledger",
  authorize(Role.SELLER),
  catalogController.getLedger,
);

sellerRoutes.get(
  "/orders",
  authorize(Role.SELLER),
  fulfillmentController.getOrders,
);
sellerRoutes.get(
  "/orders/:sellerOrderNo",
  authorize(Role.SELLER),
  fulfillmentController.getOrder,
);
sellerRoutes.post(
  "/orders/:id/accept",
  authorize(Role.SELLER),
  fulfillmentController.accept,
);
sellerRoutes.post(
  "/orders/:id/reject",
  authorize(Role.SELLER),
  validate(rejectOrderSchema),
  fulfillmentController.reject,
);
sellerRoutes.post(
  "/orders/:id/status",
  authorize(Role.SELLER),
  validate(sellerOrderStatusSchema),
  fulfillmentController.transition,
);
sellerRoutes.post(
  "/orders/:id/packed-weight",
  authorize(Role.SELLER),
  validate(packedWeightSchema),
  fulfillmentController.setPackedWeight,
);
sellerRoutes.get(
  "/analytics",
  authorize(Role.SELLER),
  fulfillmentController.analytics,
);
