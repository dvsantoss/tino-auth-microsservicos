# Contratos entre os serviços

Este arquivo define tudo o que o `auth-service` e o `finance-service` trocam entre si. Se um serviço seguir este contrato, ele funciona com o outro sem precisar ler o código do outro.

Qualquer mudança aqui precisa ser combinada entre os dois donos antes de entrar na `main`.

---

## 1. Evento `user.registered` (RabbitMQ)

O `auth-service` publica este evento depois de salvar um usuário novo. O `finance-service` consome o evento e cria as categorias padrão desse usuário.

```
auth-service ──publish──▶ exchange "tino.events" ──routing key "user.registered"──▶ fila "finance.user-registered" ──▶ finance-service
```

### Infraestrutura

| Item | Valor | Quem declara |
| --- | --- | --- |
| Exchange | `tino.events`, tipo `topic`, `durable: true` | os dois serviços (declarar é idempotente) |
| Routing key | `user.registered` | `auth-service` (ao publicar) |
| Fila | `finance.user-registered`, `durable: true` | `finance-service` |
| Binding | fila `finance.user-registered` ← exchange `tino.events` com a chave `user.registered` | `finance-service` |

### Publicação (auth-service)

- A mensagem é publicada com `persistent: true` e `contentType: "application/json"`.
- Se a publicação falhar, o cadastro **não** é desfeito: o usuário continua salvo e a resposta continua sendo 201.

### Consumo (finance-service)

- Usa `ack` manual: só confirma a mensagem **depois** de salvar as categorias.
- Precisa ser **idempotente**: a mesma mensagem pode chegar mais de uma vez, e isso não pode duplicar categorias.
- Mensagem com JSON inválido ou sem `data.userId` é descartada com `nack` sem reenfileirar (`requeue: false`).

### Corpo da mensagem

```json
{
  "event": "user.registered",
  "occurredAt": "2026-12-02T14:30:00.000Z",
  "data": {
    "userId": "8f14e45f-ceea-4e6b-9a3f-2b1c7d5e6a90",
    "name": "Davi",
    "email": "davi@tino.local"
  }
}
```

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `event` | `string` | Sempre `"user.registered"` |
| `occurredAt` | `string` | Data e hora do cadastro em ISO 8601, UTC (`new Date().toISOString()`) |
| `data.userId` | `string` | UUID do usuário no `auth-service` |
| `data.name` | `string` | Nome do usuário |
| `data.email` | `string` | E-mail do usuário |

A senha e o hash da senha **nunca** vão no evento.

---

## 2. Token JWT

O `auth-service` gera o token no login. O `finance-service` confere o token **localmente**, sem chamar o `auth-service`.

| Item | Valor |
| --- | --- |
| Algoritmo | `HS256` |
| Validade | 1 hora (`expiresIn: "1h"`) |
| Segredo | variável de ambiente `JWT_SECRET`, com o **mesmo valor** nos dois serviços |
| Envio | cabeçalho `Authorization: Bearer <token>` |

### Payload

```json
{
  "sub": "8f14e45f-ceea-4e6b-9a3f-2b1c7d5e6a90",
  "email": "davi@tino.local",
  "iat": 1796221800,
  "exp": 1796225400
}
```

| Campo | Descrição |
| --- | --- |
| `sub` | UUID do usuário (o mesmo `userId` do evento) |
| `email` | E-mail do usuário |
| `iat` / `exp` | Emissão e expiração, preenchidos automaticamente pela biblioteca |

No `finance-service`, o `requireAuth` grava `sub` em `req.userId`. Sem token, token com assinatura inválida ou token expirado → **401**.

---

## 3. Padrão de erros da API

Toda resposta de erro tem o mesmo formato, com a mensagem em pt-BR:

```json
{ "message": "E-mail ou senha inválidos." }
```

| Status | Quando usar |
| --- | --- |
| `400` | Corpo da requisição inválido (falha na validação do zod) |
| `401` | Sem token, token inválido ou expirado, ou credenciais erradas no login |
| `404` | Recurso não existe **ou** pertence a outro usuário (não revela que ele existe) |
| `409` | Conflito, como e-mail já cadastrado |
| `500` | Erro inesperado (`{ "message": "Erro interno do servidor." }`), sem expor detalhes |

Os dois serviços expõem `GET /health` → `200 { "status": "ok" }`.

---

## 4. Padrão de código

### Pastas

Os dois serviços seguem a mesma estrutura dentro de `src/`:

```
src/
├── controllers/   # recebe a requisição HTTP e devolve a resposta
├── services/      # regras de negócio
├── repositories/  # acesso ao banco (Prisma)
├── models/        # tipos e interfaces do domínio
├── dtos/          # formato e validação (zod) dos dados de entrada
├── routes/        # definição das rotas
├── middlewares/   # requireAuth, tratamento de erros
└── server.ts      # monta as dependências e sobe o servidor
```

Cada serviço pode ter pastas próprias para a sua parte: `observers/` no `auth-service` e `consumers/` no `finance-service`.

### Convenções

- O código (variáveis, funções, classes, arquivos) é escrito em **inglês**.
- Mensagens para o usuário e comentários são escritos em **pt-BR**.
- Uma requisição passa por `Controller → Service → Repository`. O controller não acessa o banco, e o repository não tem regra de negócio.
- As dependências são recebidas pelo construtor, tipadas por interface, e as classes concretas são criadas só no `server.ts`.
