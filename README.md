## Blog Backend

NestJS-based Blog Management API featuring JWT authentication, role-based authorization, transactional TypeORM workflows, and Redis-backed caching.

### Prerequisites

- Node.js 18+
- npm 8+
- Docker & Docker Compose

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and adjust values
cp .env.example .env

# 3. Start required services
docker compose up -d

# 4. Seed initial users (admin & author)
npm run seed

# 5. Run the API in watch mode
npm run start:dev
```

Swagger UI is available at `http://localhost:3000/docs` (Bearer auth enabled).

### Environment

Key variables (`.env`):

- `DB_*` – MySQL connection details
- `REDIS_*` – Redis host/port
- `JWT_SECRET` – JWT signing secret (required)
- `AKISMET_API_KEY` – optional, enables spam detection
- `BLOG_URL` – public-facing blog URL for Akismet payloads
- `SEED_ADMIN_PASSWORD` / `SEED_AUTHOR_PASSWORD` – optional overrides for seed script

> TypeORM runs in synchronize mode for local development. Plan migrations before production.

### Available Scripts

```bash
npm run start        # start without watch
npm run start:dev    # start in watch mode
npm run lint         # lint with ESLint
npm run test         # unit tests
npm run test:cov     # coverage report
npm run seed         # populate admin & author accounts
```

### API Overview

Authentication:

```bash
# Register
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice","email":"alice@example.com","password":"Secret123!"}'

# Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"Secret123!"}'
```

Posts:

```bash
ACCESS_TOKEN=...

# Create draft post
curl -X POST http://localhost:3000/posts \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"My first post","content":"Hello world","tagNames":["nestjs","backend"]}'

# Publish post
curl -X PATCH http://localhost:3000/posts/1/publish \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# List published posts (cached for 60s)
curl http://localhost:3000/posts?page=1&tag=nestjs
```

Comments:

```bash
curl -X POST http://localhost:3000/posts/1/comments \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content":"Great article!"}'
```

### Testing

```bash
npm run lint
npm run test
```

Both commands must pass before opening a pull request.

### Architecture Notes

- Authentication via JWT + Passport with Admin/Author/Reader roles
- Redis cache wrapper with pattern invalidation for post listings
- QueryRunner-driven transactions for posts and comments
- Optional Akismet spam detection fallback when API key absent
- Seed script provisions admin/author accounts for local testing

### Troubleshooting

- Ensure Docker containers (`mysql`, `redis`) are healthy (`docker compose ps`).
- When updating schema, restart `npm run start:dev` to pick up entity changes.
- Akismet calls are skipped when `AKISMET_API_KEY` is empty (dev-friendly default).

