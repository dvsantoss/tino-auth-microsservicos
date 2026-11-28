import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import { EmailAlreadyRegisteredError } from "../errors/EmailAlreadyRegisteredError.js";
import type { User } from "../models/User.js";
import type { CreateUserData, IUserRepository } from "./IUserRepository.js";

const UNIQUE_CONSTRAINT_VIOLATION = "P2002";

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(data: CreateUserData): Promise<User> {
    try {
      return await this.prisma.user.create({ data });
    } catch (error) {
      // Dois cadastros simultâneos com o mesmo e-mail: o índice único do banco barra o segundo
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION
      ) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }
}
