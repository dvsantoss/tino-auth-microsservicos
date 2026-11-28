import type { Request, Response } from "express";
import { z } from "zod";
import { createAccountDto, updateAccountDto } from "../dtos/accountDto.js";
import type { AccountService } from "../services/AccountService.js";

const accountIdDto = z.string().uuid();

export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  list = async (req: Request, res: Response) => {
    const accounts = await this.accounts.list(req.userId!);
    res.json(accounts);
  };

  create = async (req: Request, res: Response) => {
    const data = createAccountDto.parse(req.body);
    const account = await this.accounts.create(req.userId!, data);
    res.status(201).json(account);
  };

  update = async (req: Request, res: Response) => {
    const id = accountIdDto.parse(req.params.id);
    const data = updateAccountDto.parse(req.body);
    const account = await this.accounts.update(req.userId!, id, data);
    if (!account) {
      res.status(404).json({ message: "Conta não encontrada." });
      return;
    }
    res.json(account);
  };
}
