import "dotenv/config";
import express from "express";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { AuthController } from "./controllers/AuthController.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { createRequireAuth } from "./middlewares/requireAuth.js";
import { RabbitMQPublisher } from "./messaging/RabbitMQPublisher.js";
import type { AuthDomainEvent } from "./models/AuthDomainEvent.js";
import { AuditLogObserver } from "./observers/AuditLogObserver.js";
import { EventBus } from "./observers/EventBus.js";
import { PublishToQueueObserver } from "./observers/PublishToQueueObserver.js";
import { PrismaAuthEventRepository } from "./repositories/PrismaAuthEventRepository.js";
import { PrismaUserRepository } from "./repositories/PrismaUserRepository.js";
import { createAuthRoutes } from "./routes/authRoutes.js";
import { AuthService } from "./services/AuthService.js";
import { BcryptPasswordHasher } from "./services/BcryptPasswordHasher.js";
import { JwtTokenService } from "./services/JwtTokenService.js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`A variável de ambiente ${name} não foi definida.`);
  }
  return value;
}

const port = Number(process.env["PORT"] ?? 3001);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv("DATABASE_URL") }),
});

// Único lugar que conhece as classes concretas (DIP)
const userRepository = new PrismaUserRepository(prisma);
const passwordHasher = new BcryptPasswordHasher();
const tokenService = new JwtTokenService(requireEnv("JWT_SECRET"));
const publisher = new RabbitMQPublisher(requireEnv("RABBITMQ_URL"));

// Observer: inscreve quem reage aos eventos de autenticação
const events = new EventBus<AuthDomainEvent>();
events.subscribe(new AuditLogObserver(new PrismaAuthEventRepository(prisma)));
events.subscribe(new PublishToQueueObserver(publisher));

const authService = new AuthService(userRepository, passwordHasher, tokenService, events);
const authController = new AuthController(authService);

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/auth", createAuthRoutes(authController, createRequireAuth(tokenService)));
app.use((_req, res) => {
  res.status(404).json({ message: "Rota não encontrada." });
});
app.use(errorHandler);

// Sem RabbitMQ o serviço sobe mesmo assim: só a publicação na fila falha
await publisher.connect().catch((error) => {
  console.error("[RabbitMQ] Não foi possível conectar:", error.message);
});

app.listen(port, () => {
  console.log(`auth-service rodando na porta ${port}`);
});
