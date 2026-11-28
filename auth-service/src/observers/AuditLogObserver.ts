import type { AuthDomainEvent } from "../models/AuthDomainEvent.js";
import type { IAuthEventRepository } from "../repositories/IAuthEventRepository.js";
import type { IObserver } from "./IObserver.js";

export class AuditLogObserver implements IObserver<AuthDomainEvent> {
  constructor(private readonly authEvents: IAuthEventRepository) {}

  update(event: AuthDomainEvent): Promise<void> {
    return this.authEvents.create({
      userId: event.userId,
      type: event.type,
      createdAt: event.occurredAt,
    });
  }
}
