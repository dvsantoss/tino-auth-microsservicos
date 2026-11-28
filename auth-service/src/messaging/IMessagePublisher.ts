export interface IMessagePublisher {
  publish(exchange: string, routingKey: string, message: object): Promise<void>;
}
