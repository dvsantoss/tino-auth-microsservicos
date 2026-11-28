import type { PrismaClient } from "../generated/prisma/client.js";
import type { CreateAuthEventData, IAuthEventRepository } from "./IAuthEventRepository.js";

export class PrismaAuthEventRepository implements IAuthEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateAuthEventData): Promise<void> {
    await this.prisma.authEvent.create({ data });
  }
}
