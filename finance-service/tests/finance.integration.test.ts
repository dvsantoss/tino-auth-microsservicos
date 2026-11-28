import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { AccountController } from "../src/controllers/AccountController.js";
import { CategoryController } from "../src/controllers/CategoryController.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaAccountRepository } from "../src/repositories/PrismaAccountRepository.js";
import { PrismaCategoryRepository } from "../src/repositories/PrismaCategoryRepository.js";
import { AccountService } from "../src/services/AccountService.js";
import { CategoryService } from "../src/services/CategoryService.js";

test("rotas protegidas isolam dados por usuário", async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Defina DATABASE_URL para o teste de integração.");

  const secret = "segredo-de-teste-local";
  const userA = randomUUID();
  const userB = randomUUID();
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const accounts = new AccountController(new AccountService(new PrismaAccountRepository(prisma)));
  const categories = new CategoryController(new CategoryService(new PrismaCategoryRepository(prisma)));
  const server = createApp(accounts, categories, secret).listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const tokenA = jwt.sign({ email: "a@example.com" }, secret, { algorithm: "HS256", subject: userA, expiresIn: "1h" });
  const tokenB = jwt.sign({ email: "b@example.com" }, secret, { algorithm: "HS256", subject: userB, expiresIn: "1h" });

  async function request(path: string, token?: string, method = "GET", body?: object) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json() };
  }

  try {
    assert.deepEqual(await request("/health"), { status: 200, body: { status: "ok" } });
    assert.equal((await request("/accounts")).status, 401);
    assert.equal((await request("/categories", "invalido")).status, 401);
    const expired = jwt.sign({ email: "a@example.com" }, secret, { subject: userA, expiresIn: -1 });
    assert.equal((await request("/accounts", expired)).status, 401);

    const created = await request("/accounts", tokenA, "POST", {
      name: "Conta principal", type: "CHECKING", initialBalance: 12500,
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.userId, userA);
    assert.equal(created.body.initialBalance, 12500);
    assert.equal((await request("/accounts", tokenB)).body.length, 0);
    assert.equal((await request(`/accounts/${created.body.id}`, tokenB, "PATCH", { name: "Outra" })).status, 404);

    const updated = await request(`/accounts/${created.body.id}`, tokenA, "PATCH", { initialBalance: -100 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.initialBalance, -100);
    assert.equal((await request("/accounts", tokenA)).body.length, 1);

    const category = await request("/categories", tokenA, "POST", {
      name: "Salário", type: "INCOME", color: "#228B22",
    });
    assert.equal(category.status, 201);
    assert.equal(category.body.userId, userA);
    assert.equal((await request("/categories", tokenB)).body.length, 0);
    assert.equal((await request("/categories", tokenA)).body.length, 1);
    assert.equal((await request("/categories", tokenA, "POST", {
      name: "Salário", type: "INCOME", color: "#228B22",
    })).status, 409);
    assert.equal((await request("/accounts", tokenA, "POST", {
      name: "Inválida", type: "CHECKING", initialBalance: 1.5,
    })).status, 400);
    const malformed = await fetch(`${baseUrl}/accounts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenA}`, "Content-Type": "application/json" },
      body: "{",
    });
    assert.equal(malformed.status, 400);
    assert.deepEqual(await malformed.json(), { message: "JSON inválido." });
  } finally {
    await prisma.account.deleteMany({ where: { userId: { in: [userA, userB] } } });
    await prisma.category.deleteMany({ where: { userId: { in: [userA, userB] } } });
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
});
