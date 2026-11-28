import { Router } from "express";
import type { CategoryController } from "../controllers/CategoryController.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

export function categoryRoutes(controller: CategoryController): Router {
  const router = Router();
  router.get("/", asyncHandler(controller.list));
  router.post("/", asyncHandler(controller.create));
  return router;
}
