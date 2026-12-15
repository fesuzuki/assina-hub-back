# AssinaHub Backend (`assina-hub-back`)

API REST em **Node.js + Express 5 + MongoDB Atlas** preparada para deploy no **Render**, construída a partir dos modelos e chamadas do projeto iOS `projeto-final-treinamento-ios-equipe-5`.

## Funcionalidades e Compatibilidade com o App iOS

A API espelha os contratos de `AuthenticationService`, `SubscriptionService`, `HomeViewModel`, `AnalyticsViewModel`, `ProfileViewModel` e `HistoryService`:

- **Autenticação JWT** (`register`, `login`, `logout`, `me`) com senhas criptografadas (`bcryptjs`).
- **Perfil do usuário** (`AppUser`: `id`, `name`, `email`, `profilePhoto`, `monthlySavings`).
- **Snapshot da Home** (`HomeDashboardSnapshot`: `subscriptions`, `recentActivities`, `monthlySavings`).
- **Histórico de gastos mensais** (`[MonthlySpending]`: `month`, `amount`) para a aba **Analytics/Dashboard**.
- **Lembretes de renovação** (`[SubscriptionReminder]`) para assinaturas vencendo em até N dias.
- **CRUD completo de Assinaturas** + ação de **renovação** (`POST /api/subscriptions/:id/renew`), que avança `dueDate` e registra a atividade automaticamente.
- **Histórico de atividades / pagamentos** (`GET/POST/DELETE /api/activities`).
- **Seed automático opcional da conta demo** (`demo@assinahub.com` / `demo123`) com as mesmas 5 assinaturas de exemplo (`Spotify`, `Netflix`, `YouTube`, `Figma`, `iCloud+`) e histórico de 6 meses.

> Todos os `id` de assinaturas e atividades são **UUID v4** e todas as datas seguem **ISO 8601 UTC**, prontos para decodificação direta com `JSONDecoder` + `.iso8601` no Swift.

---

## Pré-requisitos

- **Node.js 20+**
- Conta gratuita no [MongoDB Atlas](https://www.mongodb.com/atlas)
- Conta gratuita no [Render](https://render.com)

---

## Configuração do MongoDB Atlas

1. Acesse o MongoDB Atlas e crie um cluster gratuito (**M0 Free**).
2. Em **Database Access**, crie um usuário e senha com permissão de leitura e escrita (`Read and write to any database`).
3. Em **Network Access**, adicione `0.0.0.0/0` (*Allow Access from Anywhere*) para permitir conexões a partir do Render (ou adicione os IPs de saída do Render).
4. Em **Clusters → Connect → Drivers (Node.js)**, copie a string de conexão e adicione o nome do banco (`assinahub`):

```text
mongodb+srv://<usuario>:<senha>@<cluster>.mongodb.net/assinahub?retryWrites=true&w=majority
```

---

## Executando Localmente

### Com Docker Compose (recomendado)

Sobe o MongoDB 7 já populado com a base de exemplo (`demo@assinahub.com` / `demo123`) e a API em `http://localhost:3001`:

```bash
docker compose up --build
```

Para subir **apenas o MongoDB** (já populado) e rodar a API direto no Node:

```bash
docker compose up -d mongo
# Em .env use: MONGODB_URI=mongodb://localhost:27017/assinahub
npm run dev
```

> Para recriar a base de exemplo do zero: `docker compose down -v && docker compose up --build`.

### Sem Docker (usando MongoDB Atlas)

```bash
npm install
cp .env.example .env
# Edite o arquivo .env preenchendo MONGODB_URI e JWT_SECRET

# Subir em modo desenvolvimento (auto-reload)
npm run dev

# Executar testes automatizados
npm test

# (Opcional) Popular/resetar dados da conta demo manualmente
npm run seed
npm run seed -- --reset
```

---

## Deploy no Render

O repositório já inclui [`render.yaml`](./render.yaml) pronto para **Blueprint Deploy**:

1. Faça push deste repositório para o GitHub.
2. No painel do Render, clique em **New → Blueprint** e conecte o repositório `assina-hub-back` (ou crie um **Web Service** manual com Build Command `npm install` e Start Command `npm start`).
3. Configure as variáveis de ambiente no Render:
   - `MONGODB_URI`: string de conexão do MongoDB Atlas (obrigatória).
   - `JWT_SECRET`: gerado automaticamente pelo `render.yaml` (ou defina um segredo forte).
   - `JWT_EXPIRES_IN`: `30d` (opcional).
   - `SEED_DEMO_USER`: `true` para criar a conta demo `demo@assinahub.com` / `demo123` automaticamente na primeira inicialização.
4. O health check do Render está configurado em `GET /api/health`.

---

## Endpoints da API

Todas as rotas protegidas exigem o header:

```http
Authorization: Bearer <token>
```

### Saúde do serviço
| Método | Rota | Auth | Descrição |
| :--- | :--- | :---: | :--- |
| `GET` | `/` | Não | Informações básicas da API |
| `GET` | `/api/health` | Não | Status da API e conexão com o MongoDB Atlas |

### Autenticação e Usuário
| Método | Rota | Auth | Descrição |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/register` | Não | Cadastra usuário e retorna `{ token, user }` |
| `POST` | `/api/auth/login` | Não | Autentica com `{ email, password }` e retorna `{ token, user }` |
| `POST` | `/api/auth/logout` | Sim | Encerra sessão |
| `GET` | `/api/auth/me` | Sim | Retorna o `AppUser` autenticado |
| `GET` | `/api/users/me` | Sim | Retorna o perfil do usuário |
| `PATCH` | `/api/users/me` | Sim | Atualiza `name`, `profilePhoto` e/ou `monthlySavings` |

### Dashboard (Home & Analytics)
| Método | Rota | Auth | Descrição |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/dashboard/home` | Sim | Retorna `{ subscriptions, recentActivities, monthlySavings }` (`HomeDashboardSnapshot`) |
| `GET` | `/api/dashboard/spending-history?months=6` | Sim | Retorna `[{ month, amount }]` (`[MonthlySpending]`, 1 a 24 meses) |
| `GET` | `/api/dashboard/reminders?days=7` | Sim | Retorna lembretes das assinaturas vencendo em até `days` dias |

### Assinaturas
| Método | Rota | Auth | Descrição |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/subscriptions` | Sim | Lista assinaturas (filtros: `?isActive=true|false`, `?category=entertainment|productivity|other`) |
| `POST` | `/api/subscriptions` | Sim | Cria nova assinatura |
| `GET` | `/api/subscriptions/:id` | Sim | Busca assinatura por UUID |
| `PUT` / `PATCH` | `/api/subscriptions/:id` | Sim | Atualiza assinatura |
| `POST` | `/api/subscriptions/:id/renew` | Sim | Renova assinatura (avança `dueDate` e registra atividade) |
| `DELETE` | `/api/subscriptions/:id` | Sim | Remove assinatura |

### Atividades / Histórico de Pagamentos
| Método | Rota | Auth | Descrição |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/activities` | Sim | Lista atividades (filtros: `?months=6`, `?limit=50`, `?subscriptionId=<uuid>`) |
| `POST` | `/api/activities` | Sim | Registra atividade/pagamento manualmente |
| `DELETE` | `/api/activities/:id` | Sim | Remove atividade |

### Marcas
| Método | Rota | Auth | Descrição |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/brands` | Sim | Lista o catálogo de marcas (`type`, `symbol`, `tintHex`) ordenado por `type` |

---

## Formato dos Modelos JSON

### `SubscriptionBrand`
No envio (`POST`/`PATCH`), aceita tanto string (`"spotify"`) quanto objeto. Nas respostas, sempre retorna no formato estruturado:

```json
{ "type": "spotify" }
```
ou marca genérica:
```json
{ "type": "generic", "symbol": "creditcard.fill", "tintHex": 6514417 }
```

Marcas nativas suportadas: `spotify`, `netflix`, `icloud`, `figma`, `youtube`, `generic`.

### Exemplo de criação de assinatura (`POST /api/subscriptions`)

```bash
curl -X POST https://SEU-APP.onrender.com/api/subscriptions \
  -H "Authorization: Bearer <SEU_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Netflix",
    "planName": "Premium",
    "price": 59.90,
    "dueDate": "2026-12-15T00:00:00.000Z",
    "category": "entertainment",
    "brand": { "type": "netflix" },
    "billingCycle": "monthly",
    "isActive": true
  }'
```
