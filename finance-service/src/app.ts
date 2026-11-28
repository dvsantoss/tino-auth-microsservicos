import express from "express";
import type { AccountController } from "./controllers/AccountController.js";
import type { CategoryController } from "./controllers/CategoryController.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { requireAuth } from "./middlewares/requireAuth.js";
import { accountRoutes } from "./routes/accountRoutes.js";
import { categoryRoutes } from "./routes/categoryRoutes.js";

export function createApp(accounts: AccountController, categories: CategoryController, jwtSecret: string) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/accounts", requireAuth(jwtSecret), accountRoutes(accounts));
  app.use("/categories", requireAuth(jwtSecret), categoryRoutes(categories));
  app.use(errorHandler);
  return app;
}
