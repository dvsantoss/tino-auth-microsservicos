export interface TokenPayload {
  userId: string;
  email: string;
}

export interface ITokenService {
  sign(payload: TokenPayload): string;
  // Retorna null se o token for inválido ou estiver expirado
  verify(token: string): TokenPayload | null;
}
