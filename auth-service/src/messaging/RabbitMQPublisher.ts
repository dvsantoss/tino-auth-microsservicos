import amqp, { type ConfirmChannel } from "amqplib";
import type { IMessagePublisher } from "./IMessagePublisher.js";
import { EVENTS_EXCHANGE } from "./topology.js";

export class RabbitMQPublisher implements IMessagePublisher {
  private channel: ConfirmChannel | null = null;

  constructor(private readonly url: string) {}

  async connect(): Promise<void> {
    const connection = await amqp.connect(this.url);
    connection.on("error", (error) => console.error("[RabbitMQ] Erro na conexão:", error));
    connection.on("close", () => {
      this.channel = null;
      console.warn("[RabbitMQ] Conexão encerrada.");
    });

    // Confirm channel: o broker avisa quando recebeu cada mensagem
    const channel = await connection.createConfirmChannel();
    await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
    this.channel = channel;
    console.log("[RabbitMQ] Conectado.");
  }

  publish(exchange: string, routingKey: string, message: object): Promise<void> {
    const channel = this.channel;
    if (!channel) {
      return Promise.reject(new Error("Sem conexão com o RabbitMQ."));
    }

    return new Promise((resolve, reject) => {
      channel.publish(
        exchange,
        routingKey,
        Buffer.from(JSON.stringify(message)),
        { persistent: true, contentType: "application/json" },
        (error) => (error ? reject(error) : resolve()),
      );
    });
  }
}
