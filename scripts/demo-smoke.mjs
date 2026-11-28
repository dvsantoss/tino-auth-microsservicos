import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const project = `tino-demo-${Date.now()}`;
const example = Object.fromEntries(
  readFileSync(resolve(root, ".env.example"), "utf8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => line.split(/=(.*)/s).slice(0, 2)),
);

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return String(port);
}

const ports = {};
const selectedPorts = new Set();
for (const name of ["AUTH_PORT", "FINANCE_PORT", "RABBITMQ_PORT", "RABBITMQ_MANAGEMENT_PORT", "AUTH_DB_PORT", "FINANCE_DB_PORT"]) {
  let port;
  do {
    port = await freePort();
  } while (selectedPorts.has(port));
  selectedPorts.add(port);
  ports[name] = port;
}
const composeEnv = { ...process.env, ...example, ...ports };

function compose(...args) {
  const result = spawnSync("docker", ["compose", "--env-file", ".env.example", "-p", project, ...args], {
    cwd: root,
    env: composeEnv,
    encoding: "utf8",
    timeout: 300000,
    maxBuffer: 10 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`docker compose ${args.join(" ")} falhou: ${result.error?.message ?? result.stderr}`);
  }
  return result.stdout;
}

const authUrl = `http://127.0.0.1:${ports.AUTH_PORT}`;
const financeUrl = `http://127.0.0.1:${ports.FINANCE_PORT}`;
const queueUrl = `http://127.0.0.1:${ports.RABBITMQ_MANAGEMENT_PORT}/api/queues/%2F/finance.user-registered`;
const rabbitAuth = `Basic ${Buffer.from(`${example.RABBITMQ_USER}:${example.RABBITMQ_PASSWORD}`).toString("base64")}`;

async function api(url, method = "GET", body, token) {
  const response = await fetch(url, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

async function waitFor(label, check, timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch { /* O serviço ainda pode estar iniciando. */ }
    await delay(500);
  }
  throw new Error(`Tempo esgotado ao aguardar: ${label}`);
}

async function register(name, email) {
  const result = await api(`${authUrl}/auth/register`, "POST", { name, email, password: "senha123" });
  assert.equal(result.status, 201, `Cadastro de ${name}: ${JSON.stringify(result.body)}`);
  return result.body;
}

async function login(email) {
  const result = await api(`${authUrl}/auth/login`, "POST", { email, password: "senha123" });
  assert.equal(result.status, 200, `Login de ${email}: ${JSON.stringify(result.body)}`);
  assert.ok(result.body.token);
  return result.body.token;
}

async function categories(token) {
  return api(`${financeUrl}/categories`, "GET", undefined, token);
}

async function queueReady() {
  const response = await fetch(queueUrl, { headers: { Authorization: rabbitAuth } });
  assert.equal(response.status, 200);
  return (await response.json()).messages_ready;
}

function expiredToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const input = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, email: user.email, iat: now - 7200, exp: now - 3600 })}`;
  const signature = createHmac("sha256", example.JWT_SECRET).update(input).digest("base64url");
  return `${input}.${signature}`;
}

try {
  console.log(`Iniciando ambiente novo: ${project}`);
  compose("up", "-d", "--build");
  await waitFor("health do Auth e Finance", async () =>
    (await api(`${authUrl}/health`)).status === 200 && (await api(`${financeUrl}/health`)).status === 200,
  );
  await waitFor("publisher e consumer conectados", async () => {
    const logs = compose("logs", "auth-service", "finance-service");
    return logs.includes("[RabbitMQ] Conectado.") && logs.includes("Consumidor conectado e fila pronta.");
  });
  console.log("Cinco contêineres prontos.");

  const ana = await register("Ana", "ana@tino.local");
  const anaToken = await login(ana.email);
  await waitFor("categorias da Ana", async () => (await categories(anaToken)).body.length === 8);
  const createdAccount = await api(`${financeUrl}/accounts`, "POST", {
    name: "Conta principal", type: "CHECKING", initialBalance: 12500,
  }, anaToken);
  assert.equal(createdAccount.status, 201);
  console.log("Ana cadastrada, com oito categorias e uma conta.");

  compose("stop", "finance-service");
  const bruno = await register("Bruno", "bruno@tino.local");
  await register("Carla", "carla@tino.local");
  await waitFor("duas mensagens na fila", async () => (await queueReady()) === 2);
  console.log("Finance parado: dois cadastros responderam 201 e duas mensagens aguardam na fila.");

  compose("start", "finance-service");
  await waitFor("health do Finance após retorno", async () => (await api(`${financeUrl}/health`)).status === 200);
  const brunoToken = await login(bruno.email);
  await waitFor("categorias do Bruno", async () => (await categories(brunoToken)).body.length === 8);
  await waitFor("fila vazia", async () => (await queueReady()) === 0);
  console.log("Finance voltou e processou as mensagens pendentes.");

  compose("stop", "auth-service");
  const accounts = await api(`${financeUrl}/accounts`, "GET", undefined, anaToken);
  assert.equal(accounts.status, 200);
  assert.equal(accounts.body.length, 1);
  assert.equal((await api(`${financeUrl}/accounts`, "GET", undefined, "invalido")).status, 401);
  assert.equal((await api(`${financeUrl}/accounts`, "GET", undefined, expiredToken(ana))).status, 401);
  console.log("Com Auth parado, Finance atende Ana; tokens inválido e expirado retornam 401.");
  console.log("Demo concluída com sucesso.");
} finally {
  try {
    compose("down", "-v", "--remove-orphans");
    console.log(`Ambiente de teste ${project} removido.`);
  } catch (error) {
    console.error(error);
  }
}
