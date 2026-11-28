import { AppError } from "../errors/AppError.js";
import { EmailAlreadyRegisteredError } from "../errors/EmailAlreadyRegisteredError.js";
import type { LoginDTO } from "../dtos/LoginDTO.js";
import type { RegisterDTO } from "../dtos/RegisterDTO.js";
import { toPublicUser, type PublicUser } from "../models/User.js";
import type { IUserRepository } from "../repositories/IUserRepository.js";
import type { IPasswordHasher } from "./IPasswordHasher.js";
import type { ITokenService } from "./ITokenService.js";

const INVALID_CREDENTIALS_MESSAGE = "E-mail ou senha inválidos.";

export class AuthService {
  // DIP: depende só de interfaces; as classes concretas são escolhidas no server.ts
  constructor(
    private readonly users: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
  ) {}

  async register({ name, email, password }: RegisterDTO): Promise<PublicUser> {
    if (await this.users.findByEmail(email)) {
      throw new EmailAlreadyRegisteredError();
    }

    const passwordHash = await this.passwordHasher.hash(password);
    const user = await this.users.create({ name, email, passwordHash });

    return toPublicUser(user);
  }

  async login({ email, password }: LoginDTO): Promise<{ token: string }> {
    const user = await this.users.findByEmail(email);
    const isPasswordValid =
      user !== null && (await this.passwordHasher.compare(password, user.passwordHash));

    // Mesma mensagem nos dois casos para não revelar quais e-mails estão cadastrados
    if (!user || !isPasswordValid) {
      throw new AppError(INVALID_CREDENTIALS_MESSAGE, 401);
    }

    const token = this.tokenService.sign({ userId: user.id, email: user.email });
    return { token };
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404);
    }
    return toPublicUser(user);
  }
}
