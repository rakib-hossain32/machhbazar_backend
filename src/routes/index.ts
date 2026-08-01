import { Router } from "express";
import { healthRoutes } from "../modules/health/health.route";
import { authRoutes } from "../modules/auth/auth.route";
import { catalogRoutes } from "../modules/catalog/catalog.route";
import { sellerRoutes } from "../modules/seller/seller.route";
import { adminRoutes } from "../modules/admin/admin.route";
import { accountRoutes } from "../modules/account/account.route";
import { cartRoutes } from "../modules/cart/cart.route";
import { deliveryRoutes } from "../modules/delivery/delivery.route";
import { checkoutRoutes } from "../modules/checkout/checkout.route";
import { orderRoutes } from "../modules/order/order.route";
import { weightApprovalRoutes } from "../modules/fulfillment/weight-approval.route";
import {
  disputeRoutes,
  refundRoutes,
  reviewRoutes,
} from "../modules/trust/trust.route";
import { paymentWebhookRoutes } from "../modules/payment/payment.route";
import { mediaRoutes } from "../modules/media/media.route";
import {
  productRoutes,
  sellerProductRoutes,
} from "../modules/product/product.route";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/products", productRoutes);
router.use("/seller/products", sellerProductRoutes);
router.use(catalogRoutes);
router.use("/seller", sellerRoutes);
router.use("/admin", adminRoutes);
router.use("/me", accountRoutes);
router.use("/cart", cartRoutes);
router.use("/delivery", deliveryRoutes);
router.use("/checkout", checkoutRoutes);
router.use("/orders", orderRoutes);
router.use("/seller-orders", weightApprovalRoutes);
router.use("/reviews", reviewRoutes);
router.use("/disputes", disputeRoutes);
router.use("/refunds", refundRoutes);
router.use("/webhooks/payments", paymentWebhookRoutes);
router.use("/uploads", mediaRoutes);

export const apiRoutes = router;
