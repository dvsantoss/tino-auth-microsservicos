import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { createApp } from "./app.js";
import { AccountController } from "./controllers/AccountController.js";
import { CategoryController } from "./controllers/CategoryController.js";
import { PrismaAccountRepository } from "./repositories/PrismaAccountRepository.js";
import { PrismaCategoryRepository } from "./repositories/PrismaCategoryRepository.js";
import { AccountService } from "./services/AccountService.js";
import { CategoryService } from "./services/CategoryService.js";

const databaseUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;
if (!databaseUrl || !jwtSecret) {
  throw new Error("DATABASE_URL e JWT_SECRET são obrigatórias.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
const accountRepository = new PrismaAccountRepository(prisma);
const categoryRepository = new PrismaCategoryRepository(prisma);
const accountController = new AccountController(new AccountService(accountRepository));
const categoryController = new CategoryController(new CategoryService(categoryRepository));
const app = createApp(accountController, categoryController, jwtSecret);

const port = Number(process.env.PORT ?? 3002);
const server = app.listen(port, () => console.log(`Finance service ouvindo na porta ${port}.`));

function shutdown() {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
