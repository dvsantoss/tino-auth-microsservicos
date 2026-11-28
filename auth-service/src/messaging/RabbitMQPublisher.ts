import amqp, { type ConfirmChannel } from "amqplib";
import { setTimeout as sleep } from "node:timers/promises";
import type { IMessagePublisher } from "./IMessagePublisher.js";
import { EVENTS_EXCHANGE } from "./topology.js";

const RETRY_DELAY_MS = 5000;

export class RabbitMQPublisher implements IMessagePublisher {
  private channel: ConfirmChannel | null = null;
  private connecting: Promise<void> | null = null;

  constructor(private readonly url: string) {}

  // Tenta até conseguir; chamadas simultâneas reaproveitam a mesma tentativa
  connect(): Promise<void> {
    this.connecting ??= this.connectWithRetry().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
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

  private async connectWithRetry(): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      try {
        await this.openChannel();
        console.log("[RabbitMQ] Conectado.");
        return;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(
          `[RabbitMQ] Tentativa ${attempt} falhou (${reason}). Nova tentativa em ${RETRY_DELAY_MS / 1000}s.`,
        );
        await sleep(RETRY_DELAY_MS);
      }
    }
  }

  private async openChannel(): Promise<void> {
    const connection = await amqp.connect(this.url);
    connection.on("error", (error) => console.error("[RabbitMQ] Erro na conexão:", error.message));
    connection.on("close", () => {
      this.channel = null;
      console.warn("[RabbitMQ] Conexão perdida. Reconectando...");
      void this.connect();
    });

    try {
      // Confirm channel: o broker avisa quando recebeu cada mensagem
      const channel = await connection.createConfirmChannel();
      await channel.assertExchange(EVENTS_EXCHANGE, "topic", { durable: true });
      // Canal fechado sozinho (ex.: erro do broker): fecha a conexão para cair na reconexão
      channel.on("close", () => {
        this.channel = null;
        connection.close().catch(() => {});
      });
      this.channel = channel;
    } catch (error) {
      await connection.close().catch(() => {});
      throw error;
    }
  }
}
