import type { RequestHandler } from "express";
import { AppError } from "../errors/AppError.js";
import type { ITokenService } from "../services/ITokenService.js";

const BEARER_PREFIX = "Bearer ";

export function createRequireAuth(tokenService: ITokenService): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new AppError("Token não informado.", 401);
    }

    const payload = tokenService.verify(header.slice(BEARER_PREFIX.length));
    if (!payload) {
      throw new AppError("Token inválido ou expirado.", 401);
    }

    req.userId = payload.userId;
    next();
  };
}
