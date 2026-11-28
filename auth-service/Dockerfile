FROM node:22-alpine
WORKDIR /app

# O postinstall roda o prisma generate, então o schema precisa vir antes do npm ci
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

EXPOSE 3001
CMD ["sh", "-c", "npm run db:deploy && npm start"]
