import type { IMessagePublisher } from "../messaging/IMessagePublisher.js";
import { EVENTS_EXCHANGE, USER_REGISTERED_ROUTING_KEY } from "../messaging/topology.js";
import type { AuthDomainEvent } from "../models/AuthDomainEvent.js";
import type { IObserver } from "./IObserver.js";

export class PublishToQueueObserver implements IObserver<AuthDomainEvent> {
  constructor(private readonly publisher: IMessagePublisher) {}

  async update(event: AuthDomainEvent): Promise<void> {
    // O finance-service só precisa saber de cadastros
    if (event.type !== "REGISTERED") {
      return;
    }

    await this.publisher.publish(EVENTS_EXCHANGE, USER_REGISTERED_ROUTING_KEY, {
      event: USER_REGISTERED_ROUTING_KEY,
      occurredAt: event.occurredAt.toISOString(),
      data: { userId: event.userId, name: event.name, email: event.email },
    });
  }
}
