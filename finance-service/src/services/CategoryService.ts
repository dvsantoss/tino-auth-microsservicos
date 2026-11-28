import type { CreateCategoryDTO } from "../dtos/categoryDto.js";
import type { ICategoryRepository } from "../models/ICategoryRepository.js";

export class CategoryService {
  constructor(private readonly categories: ICategoryRepository) {}

  list(userId: string) {
    return this.categories.findAllByUserId(userId);
  }

  create(userId: string, data: CreateCategoryDTO) {
    return this.categories.create(userId, data);
  }
}
