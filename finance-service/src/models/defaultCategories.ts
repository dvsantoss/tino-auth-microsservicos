import type { CreateCategoryDTO } from "../dtos/categoryDto.js";

export const defaultCategories: readonly CreateCategoryDTO[] = [
  { name: "Salário", type: "INCOME", color: "#2E7D32" },
  { name: "Alimentação", type: "EXPENSE", color: "#F57C00" },
  { name: "Moradia", type: "EXPENSE", color: "#5D4037" },
  { name: "Transporte", type: "EXPENSE", color: "#1976D2" },
  { name: "Saúde", type: "EXPENSE", color: "#D32F2F" },
  { name: "Lazer", type: "EXPENSE", color: "#7B1FA2" },
  { name: "Educação", type: "EXPENSE", color: "#0097A7" },
  { name: "Outros", type: "EXPENSE", color: "#616161" },
];
