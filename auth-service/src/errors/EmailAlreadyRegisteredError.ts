import { AppError } from "./AppError.js";

export class EmailAlreadyRegisteredError extends AppError {
  constructor() {
    super("E-mail já cadastrado.", 409);
  }
}
