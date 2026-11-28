import jwt from "jsonwebtoken";
import type { ITokenService, TokenPayload } from "./ITokenService.js";

const ALGORITHM = "HS256";
const EXPIRES_IN = "1h";

export class JwtTokenService implements ITokenService {
  constructor(private readonly secret: string) {}

  sign({ userId, email }: TokenPayload): string {
    return jwt.sign({ email }, this.secret, {
      subject: userId,
      algorithm: ALGORITHM,
      expiresIn: EXPIRES_IN,
    });
  }

  verify(token: string): TokenPayload | null {
    try {
      // Fixar o algoritmo impede aceitar tokens assinados de outra forma (ex.: "none")
      const payload = jwt.verify(token, this.secret, { algorithms: [ALGORITHM] });
      if (typeof payload === "string" || !payload.sub || typeof payload.email !== "string") {
        return null;
      }
      return { userId: payload.sub, email: payload.email };
    } catch {
      return null;
    }
  }
}
