import type { Category } from "../generated/prisma/client.js";
import type { CreateCategoryDTO } from "../dtos/categoryDto.js";

export interface ICategoryRepository {
  findAllByUserId(userId: string): Promise<Category[]>;
  create(userId: string, data: CreateCategoryDTO): Promise<Category>;
  createManySkippingDuplicates(userId: string, categories: readonly CreateCategoryDTO[]): Promise<void>;
}
