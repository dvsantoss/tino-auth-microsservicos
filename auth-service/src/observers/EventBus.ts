import type { IEventBus } from "./IEventBus.js";
import type { IObserver } from "./IObserver.js";

export class EventBus<TEvent> implements IEventBus<TEvent> {
  private readonly observers: IObserver<TEvent>[] = [];

  subscribe(observer: IObserver<TEvent>): void {
    this.observers.push(observer);
  }

  async notify(event: TEvent): Promise<void> {
    // allSettled: a falha de um observer não impede os outros nem chega a quem notificou
    const results = await Promise.allSettled(
      this.observers.map((observer) => observer.update(event)),
    );

    results.forEach((result, index) => {
      if (result.status === "rejected") {
        const observerName = this.observers[index]?.constructor.name;
        console.error(`[EventBus] Falha no ${observerName}:`, result.reason);
      }
    });
  }
}
