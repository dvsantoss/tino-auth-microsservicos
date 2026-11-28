import type { Request, Response } from "express";
import { createCategoryDto } from "../dtos/categoryDto.js";
import type { CategoryService } from "../services/CategoryService.js";

export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  list = async (req: Request, res: Response) => {
    const categories = await this.categories.list(req.userId!);
    res.json(categories);
  };

  create = async (req: Request, res: Response) => {
    const data = createCategoryDto.parse(req.body);
    const category = await this.categories.create(req.userId!, data);
    res.status(201).json(category);
  };
}
