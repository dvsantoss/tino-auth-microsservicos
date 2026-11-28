import type { IObserver } from "./IObserver.js";

export interface IEventBus<TEvent> {
  subscribe(observer: IObserver<TEvent>): void;
  notify(event: TEvent): Promise<void>;
}
