import { Router } from "express";
import { catalogController } from "./catalog.controller";

export const catalogRoutes = Router();

catalogRoutes.get("/categories", catalogController.getCategories);
catalogRoutes.get("/species", catalogController.getSpecies);
catalogRoutes.get("/products", catalogController.getProducts);
catalogRoutes.get("/products/:slug", catalogController.getProduct);
catalogRoutes.get("/sellers/:slug", catalogController.getSeller);
catalogRoutes.get("/trace/:lotCode", catalogController.getPassport);
catalogRoutes.get("/search/suggestions", catalogController.getSuggestions);
