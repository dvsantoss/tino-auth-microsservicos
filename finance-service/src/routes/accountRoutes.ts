import { Router } from "express";
import type { AccountController } from "../controllers/AccountController.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

export function accountRoutes(controller: AccountController): Router {
  const router = Router();
  router.get("/", asyncHandler(controller.list));
  router.post("/", asyncHandler(controller.create));
  router.patch("/:id", asyncHandler(controller.update));
  return router;
}
