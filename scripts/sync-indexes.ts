import mongoose from "mongoose";
import { envVars } from "../src/config/env";
import { Address } from "../src/modules/account/account.model";
import { AuditLog } from "../src/modules/audit/audit.model";
import { Cart } from "../src/modules/cart/cart.model";
import { Category, FishLot, Species } from "../src/modules/catalog/catalog.model";
import { Product } from "../src/modules/product/product.model";
import { DeliverySlot, DeliveryZone } from "../src/modules/delivery/delivery.model";
import { Order, Payment, Refund, SellerOrder } from "../src/modules/order/order.model";
import { SellerProfile } from "../src/modules/seller/seller.model";
import { InventoryMovement, TraceEvent } from "../src/modules/trace/trace.model";
import { Dispute, Review } from "../src/modules/trust/trust.model";
import { MediaAsset } from "../src/modules/media/media.model";

const models = [Address, AuditLog, Cart, Category, Species, Product, FishLot, DeliveryZone, DeliverySlot, Order, SellerOrder, Payment, Refund, SellerProfile, InventoryMovement, TraceEvent, Review, Dispute, MediaAsset];

const sync = async () => {
  await mongoose.connect(envVars.DATABASE_URL);
  for (const currentModel of models) {
    await currentModel.syncIndexes();
    console.info(`Indexes synchronized: ${currentModel.modelName}`);
  }
  await mongoose.disconnect();
};

sync().catch(async (error: unknown) => {
  console.error("Index synchronization failed", error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
