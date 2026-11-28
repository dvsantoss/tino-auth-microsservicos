import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string({ error: "O e-mail é obrigatório." })
    .trim()
    .toLowerCase()
    .min(1, "O e-mail é obrigatório."),
  password: z.string({ error: "A senha é obrigatória." }).min(1, "A senha é obrigatória."),
});

export type LoginDTO = z.infer<typeof loginSchema>;
