import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

const tokenPayload = z.object({
  sub: z.string().uuid(),
  email: z.string().email(),
  iat: z.number(),
  exp: z.number(),
});

export function requireAuth(secret: string): RequestHandler {
  return (req, res, next) => {
    const match = /^Bearer\s+(\S+)$/i.exec(req.header("Authorization") ?? "");
    if (!match) {
      res.status(401).json({ message: "Token ausente ou inválido." });
      return;
    }

    try {
      const payload = tokenPayload.parse(jwt.verify(match[1], secret, { algorithms: ["HS256"] }));
      req.userId = payload.sub;
      next();
    } catch {
      res.status(401).json({ message: "Token ausente ou inválido." });
    }
  };
}
