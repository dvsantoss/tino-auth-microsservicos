import { z } from "zod";

export const createCategoryDto = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(["INCOME", "EXPENSE"]),
  color: z.string().trim().min(1).max(40),
}).strict();

export type CreateCategoryDTO = z.infer<typeof createCategoryDto>;
