import amqp, { type Channel, type ChannelModel, type ConsumeMessage } from "amqplib";
import { z } from "zod";
import type { CategoryService } from "../services/CategoryService.js";

const exchange = "tino.events";
const routingKey = "user.registered";
const queue = "finance.user-registered";

const registeredEvent = z.object({
  event: z.literal(routingKey),
  occurredAt: z.string(),
  data: z.object({
    userId: z.string().uuid(),
    name: z.string(),
    email: z.string().email(),
  }),
});

export class UserRegisteredConsumer {
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private connecting = false;

  constructor(
    private readonly url: string,
    private readonly categories: CategoryService,
    private readonly retryMs = 3000,
  ) {}

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    await this.connect();
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const connection = this.connection;
    this.connection = null;
    this.channel = null;
    await connection?.close();
  }

  private scheduleReconnect(): void {
    if (!this.running || this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, this.retryMs);
  }

  private async connect(): Promise<void> {
    if (!this.running || this.connecting || this.connection) return;
    this.connecting = true;
    let connection: ChannelModel | null = null;
    try {
      connection = await amqp.connect(this.url);
      if (!this.running) {
        await connection.close();
        return;
      }

      connection.on("error", (error) => console.error("[RabbitMQ] Erro na conexão do consumidor:", error));
      connection.on("close", () => {
        if (this.connection === connection) {
          this.connection = null;
          this.channel = null;
        }
        this.scheduleReconnect();
      });

      const channel = await connection.createChannel();
      channel.on("error", (error) => console.error("[RabbitMQ] Erro no canal do consumidor:", error));
      channel.on("close", () => {
        if (this.channel === channel) {
          this.channel = null;
          this.connection = null;
          void connection?.close().catch(() => {});
        }
        this.scheduleReconnect();
      });

      await channel.assertExchange(exchange, "topic", { durable: true });
      await channel.assertQueue(queue, { durable: true });
      await channel.bindQueue(queue, exchange, routingKey);
      await channel.prefetch(1);
      await channel.consume(queue, (message) => {
        if (message) void this.handleMessage(channel, message);
      }, { noAck: false });

      if (!this.running) {
        await connection.close();
        return;
      }

      this.connection = connection;
      this.channel = channel;
      console.log("[RabbitMQ] Consumidor conectado e fila pronta.");
    } catch (error) {
      console.error("[RabbitMQ] Não foi possível iniciar o consumidor:", error);
      await connection?.close().catch(() => {});
      this.scheduleReconnect();
    } finally {
      this.connecting = false;
    }
  }

  private async handleMessage(channel: Channel, message: ConsumeMessage): Promise<void> {
    let userId: string;
    try {
      const event = registeredEvent.parse(JSON.parse(message.content.toString("utf8")));
      userId = event.data.userId;
    } catch {
      console.warn("[RabbitMQ] Evento user.registered inválido; mensagem descartada.");
      try {
        channel.nack(message, false, false);
      } catch (error) {
        console.error("[RabbitMQ] Não foi possível descartar a mensagem:", error);
      }
      return;
    }

    try {
      await this.categories.createDefaults(userId);
      channel.ack(message);
    } catch (error) {
      console.error("[RabbitMQ] Falha ao salvar categorias padrão:", error);
      try {
        channel.nack(message, false, true);
      } catch (nackError) {
        console.error("[RabbitMQ] Não foi possível reenfileirar a mensagem:", nackError);
      }
      // Fecha o canal para aguardar antes da próxima tentativa.
      await channel.close().catch(() => {});
    }
  }
}
