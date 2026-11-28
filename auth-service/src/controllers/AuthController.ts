import type { Request, Response } from "express";
import { loginSchema } from "../dtos/LoginDTO.js";
import { registerSchema } from "../dtos/RegisterDTO.js";
import type { AuthService } from "../services/AuthService.js";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const dto = registerSchema.parse(req.body);
    const user = await this.authService.register(dto);
    res.status(201).json(user);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const dto = loginSchema.parse(req.body);
    const result = await this.authService.login(dto);
    res.json(result);
  };

  me = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.getProfile(req.userId!);
    res.json(user);
  };
}
