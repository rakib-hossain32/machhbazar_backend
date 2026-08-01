import { Router } from "express";
import { deliveryController } from "./delivery.controller";
export const deliveryRoutes = Router();

deliveryRoutes.get("/zones", deliveryController.getZones);
deliveryRoutes.get("/slots", deliveryController.getSlots);
