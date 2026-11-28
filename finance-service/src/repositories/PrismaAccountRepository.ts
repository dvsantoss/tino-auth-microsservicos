import type { PrismaClient } from "../generated/prisma/client.js";
import type { CreateAccountDTO, UpdateAccountDTO } from "../dtos/accountDto.js";
import type { IAccountRepository } from "../models/IAccountRepository.js";

export class PrismaAccountRepository implements IAccountRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAllByUserId(userId: string) {
    return this.prisma.account.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  }

  create(userId: string, data: CreateAccountDTO) {
    return this.prisma.account.create({ data: { ...data, userId } });
  }

  async updateByIdAndUserId(id: string, userId: string, data: UpdateAccountDTO) {
    try {
      return await this.prisma.account.update({ where: { id, userId }, data });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
        return null;
      }
      throw error;
    }
  }
}
