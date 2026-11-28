import type { PrismaClient } from "../generated/prisma/client.js";
import type { CreateCategoryDTO } from "../dtos/categoryDto.js";
import type { ICategoryRepository } from "../models/ICategoryRepository.js";

export class PrismaCategoryRepository implements ICategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAllByUserId(userId: string) {
    return this.prisma.category.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  }

  create(userId: string, data: CreateCategoryDTO) {
    return this.prisma.category.create({ data: { ...data, userId } });
  }

  async createManySkippingDuplicates(userId: string, categories: readonly CreateCategoryDTO[]) {
    await this.prisma.category.createMany({
      data: categories.map((category) => ({ ...category, userId })),
      skipDuplicates: true,
    });
  }
}
