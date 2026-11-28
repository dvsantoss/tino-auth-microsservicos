import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof SyntaxError && "status" in error && error.status === 400) {
    res.status(400).json({ message: "JSON inválido." });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({ message: "Dados inválidos." });
    return;
  }

  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    res.status(409).json({ message: "Recurso já cadastrado." });
    return;
  }

  console.error(error);
  res.status(500).json({ message: "Erro interno do servidor." });
};
