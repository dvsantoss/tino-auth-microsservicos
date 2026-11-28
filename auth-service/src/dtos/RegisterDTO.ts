import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string({ error: "O nome é obrigatório." })
    .trim()
    .min(2, "O nome deve ter pelo menos 2 caracteres."),
  email: z
    .string({ error: "O e-mail é obrigatório." })
    .trim()
    .toLowerCase()
    .pipe(z.email("E-mail inválido.")),
  password: z
    .string({ error: "A senha é obrigatória." })
    .min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export type RegisterDTO = z.infer<typeof registerSchema>;
