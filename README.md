# Tino — autenticação e finanças em microsserviços

Projeto de demonstração com dois serviços independentes. O `auth-service` cadastra usuários, faz login e emite JWT. Ao cadastrar alguém, publica `user.registered` no RabbitMQ. O `finance-service` consome esse evento, cria categorias padrão e oferece contas e categorias protegidas pelo JWT. Cada serviço usa seu próprio PostgreSQL; o Finance confere o token localmente e não consulta o Auth para atender suas rotas.

O formato do evento, do token e dos erros está em [CONTRATOS.md](CONTRATOS.md).

## Executar

É necessário ter Docker com Compose. Na raiz do repositório:

```bash
cp .env.example .env
docker compose up --build
```

O `.env.example` traz valores para desenvolvimento local. Ajuste `JWT_SECRET` e as senhas em `.env` para o seu ambiente. O `.env` é ignorado pelo Git. Na primeira execução, o Compose constrói as imagens e aplica as migrações dos bancos. Antes de cadastrar usuários, aguarde os cinco contêineres iniciarem e confirme com `docker compose logs auth-service finance-service` que o Auth registrou `[RabbitMQ] Conectado.` e o Finance registrou `Consumidor conectado e fila pronta.`

| Componente | Endereço local | Finalidade |
| --- | --- | --- |
| Auth API | `http://localhost:3001` | Cadastro, login e `/auth/me` |
| Finance API | `http://localhost:3002` | Contas e categorias |
| RabbitMQ | `localhost:5672` | Mensagens AMQP |
| Painel RabbitMQ | `http://localhost:15672` | Fila e mensagens; usuário e senha em `.env` |
| Auth PostgreSQL | `localhost:5433` | Banco do Auth |
| Finance PostgreSQL | `localhost:5434` | Banco do Finance |

As portas podem ser alteradas em `.env`. As bases usam volumes Docker para persistir dados entre reinicializações.

## Usar a coleção do Postman

Importe [`postman/tino-auth-microsservicos.postman_collection.json`](postman/tino-auth-microsservicos.postman_collection.json) no Postman. A coleção contém cadastro, login, `/auth/me`, contas, categorias e `/health` dos dois serviços.

1. Envie **Cadastrar Ana**. Para repetir o cadastro, mude o e-mail; e-mail já cadastrado retorna 409.
2. Envie **Login Ana — salvar token**. O script dessa requisição guarda o JWT na variável `token` da coleção. Se mudar o e-mail ou a senha do cadastro, altere também o corpo do login.
3. Envie **Listar categorias**. O processamento do evento é assíncrono; se a resposta vier vazia logo após o cadastro, repita após alguns segundos. Você deve ver as oito categorias padrão.
4. Envie **Criar conta — salvar account_id** e depois **Atualizar conta**. `initialBalance` é um inteiro em centavos: `12500` representa R$ 125,00.

Os pedidos financeiros usam `Bearer {{token}}`. As URLs usam `auth_base_url` e `finance_base_url`, que você pode alterar nas variáveis da coleção se mudar as portas.

## Roteiro da demonstração

Use um ambiente novo ou e-mails ainda não cadastrados. Para repetir a demo no mesmo ambiente com bancos vazios, use um nome de projeto Compose diferente; não é necessário apagar seus volumes existentes.

Para verificar automaticamente todo o roteiro em um projeto Compose isolado, execute `node scripts/demo-smoke.mjs`. O script escolhe portas livres, cria volumes novos, verifica o fluxo e remove somente o ambiente de teste ao terminar.

1. Execute `docker compose up --build` e confirme os cinco contêineres. Abra `http://localhost:3001/health` e `http://localhost:3002/health`; ambos respondem `{ "status": "ok" }`.
2. No Postman, cadastre **Ana** e faça login. Envie **Listar categorias** até aparecerem as oito categorias padrão. Crie uma conta e confira **Listar contas**.
3. Execute `docker compose stop finance-service`.
4. Cadastre **Bruno** e **Carla** pelo Auth (troque `name` e `email` no corpo de **Cadastrar Ana**, mantendo uma senha de pelo menos oito caracteres). Os dois cadastros devem responder 201 mesmo com o Finance parado.
5. No painel RabbitMQ, abra **Queues and Streams** → `finance.user-registered`. O campo **Ready** deve mostrar duas mensagens aguardando processamento. As credenciais são `RABBITMQ_USER` e `RABBITMQ_PASSWORD` do `.env`.
6. Execute `docker compose start finance-service`. Aguarde a fila voltar a **Ready: 0**. Faça login como Bruno (troque o e-mail no corpo de **Login Ana — salvar token**) e consulte **Listar categorias**: as oito categorias dele devem aparecer. Refaça o login da Ana para restaurar o token dela na coleção.
7. Execute `docker compose stop auth-service`. Com o token ainda válido da Ana, **Listar contas** no Finance continua respondendo. Isso mostra que o Finance valida o JWT sem chamar o Auth.
8. Altere a variável `token` para `invalido` e envie **Listar contas**: a resposta é 401. Um token expirado também recebe 401. A validade do JWT é de uma hora.

Para religar os serviços: `docker compose start auth-service finance-service`. Para parar os contêineres sem apagar os dados: `docker compose down`.
