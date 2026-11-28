import type { CreateAccountDTO, UpdateAccountDTO } from "../dtos/accountDto.js";
import type { IAccountRepository } from "../models/IAccountRepository.js";

export class AccountService {
  constructor(private readonly accounts: IAccountRepository) {}

  list(userId: string) {
    return this.accounts.findAllByUserId(userId);
  }

  create(userId: string, data: CreateAccountDTO) {
    return this.accounts.create(userId, data);
  }

  update(userId: string, id: string, data: UpdateAccountDTO) {
    return this.accounts.updateByIdAndUserId(id, userId, data);
  }
}
