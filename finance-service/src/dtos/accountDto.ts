import { z } from "zod";

const accountFields = {
  name: z.string().trim().min(1).max(100),
  type: z.string().trim().min(1).max(40),
  initialBalance: z.number().int().safe(),
};

export const createAccountDto = z.object(accountFields).strict();
export const updateAccountDto = z.object(accountFields).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Informe pelo menos um campo para atualizar." },
);

export type CreateAccountDTO = z.infer<typeof createAccountDto>;
export type UpdateAccountDTO = z.infer<typeof updateAccountDto>;
