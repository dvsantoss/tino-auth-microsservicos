import type { Account } from "../generated/prisma/client.js";
import type { CreateAccountDTO, UpdateAccountDTO } from "../dtos/accountDto.js";

export interface IAccountRepository {
  findAllByUserId(userId: string): Promise<Account[]>;
  create(userId: string, data: CreateAccountDTO): Promise<Account>;
  updateByIdAndUserId(id: string, userId: string, data: UpdateAccountDTO): Promise<Account | null>;
}
