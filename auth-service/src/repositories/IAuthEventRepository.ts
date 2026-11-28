import type { AuthDomainEvent } from "../models/AuthDomainEvent.js";

export interface CreateAuthEventData {
  userId: string;
  type: AuthDomainEvent["type"];
  createdAt: Date;
}

export interface IAuthEventRepository {
  create(data: CreateAuthEventData): Promise<void>;
}
