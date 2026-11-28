import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ message: error.message });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({ message: error.issues[0]?.message ?? "Dados inválidos." });
    return;
  }

  // Corpo que não é um JSON válido (erro lançado pelo express.json)
  if (error?.type === "entity.parse.failed") {
    res.status(400).json({ message: "JSON inválido." });
    return;
  }

  console.error(error);
  res.status(500).json({ message: "Erro interno do servidor." });
};
