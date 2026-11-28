import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import amqp from "amqplib";
import { UserRegisteredConsumer } from "../src/consumers/UserRegisteredConsumer.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { defaultCategories } from "../src/models/defaultCategories.js";
import { PrismaCategoryRepository } from "../src/repositories/PrismaCategoryRepository.js";
import { CategoryService } from "../src/services/CategoryService.js";

async function waitFor(check: () => Promise<boolean>, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail("A condição esperada não ocorreu no prazo.");
}

test("categorias padrão são criadas uma vez e preservam categorias existentes", async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Defina DATABASE_URL para o teste de integração.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const categories = new CategoryService(new PrismaCategoryRepository(prisma));
  const userId = randomUUID();
  try {
    await categories.create(userId, { name: "Salário", type: "INCOME", color: "#123456" });
    await Promise.all([categories.createDefaults(userId), categories.createDefaults(userId)]);
    const saved = await categories.list(userId);
    assert.equal(saved.length, defaultCategories.length);
    assert.equal(saved.find((item) => item.name === "Salário")?.color, "#123456");
  } finally {
    await prisma.category.deleteMany({ where: { userId } });
    await prisma.$disconnect();
  }
});

test("consumidor salva antes do ack e não duplica mensagens repetidas", async () => {
  const databaseUrl = process.env.DATABASE_URL;
  const rabbitmqUrl = process.env.RABBITMQ_URL;
  if (!databaseUrl || !rabbitmqUrl) throw new Error("Defina DATABASE_URL e RABBITMQ_URL para o teste.");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const categories = new CategoryService(new PrismaCategoryRepository(prisma));
  const consumer = new UserRegisteredConsumer(rabbitmqUrl, categories, 100);
  const publisher = await amqp.connect(rabbitmqUrl);
  const channel = await publisher.createChannel();
  const userId = randomUUID();

  try {
    await consumer.start();
    await channel.assertExchange("tino.events", "topic", { durable: true });
    const event = {
      event: "user.registered",
      occurredAt: new Date().toISOString(),
      data: { userId, name: "Bia", email: "bia@example.com" },
    };
    channel.publish("tino.events", "user.registered", Buffer.from(JSON.stringify(event)), { persistent: true });
    await waitFor(async () => (await categories.list(userId)).length === defaultCategories.length);
    await waitFor(async () => (await channel.checkQueue("finance.user-registered")).messageCount === 0);

    channel.publish("tino.events", "user.registered", Buffer.from(JSON.stringify(event)), { persistent: true });
    await delay(200);
    assert.equal((await categories.list(userId)).length, defaultCategories.length);
    await waitFor(async () => (await channel.checkQueue("finance.user-registered")).messageCount === 0);

    channel.publish("tino.events", "user.registered", Buffer.from("{invalido"), { persistent: true });
    await delay(200);
    assert.equal((await channel.checkQueue("finance.user-registered")).messageCount, 0);
  } finally {
    await consumer.stop();
    await channel.close();
    await publisher.close();
    await prisma.category.deleteMany({ where: { userId } });
    await prisma.$disconnect();
  }
});
