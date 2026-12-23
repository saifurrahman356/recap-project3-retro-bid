# Retro Bid

Retro Bid is a REST API for a retro-style online auction marketplace. Users can register and log in, create and manage auctions, place bids, track auctions they have bid on, and maintain a personal watchlist.

The backend is built with **NestJS**, **TypeORM**, **PostgreSQL**, and **TypeScript**. It uses JWT bearer authentication and exposes an OpenAPI/Swagger interface during development.

> This repository contains the backend API. No frontend application is included.

## Contents

- [Features](#features)
- [Technology stack and dependencies](#technology-stack-and-dependencies)
- [Prerequisites](#prerequisites)
- [Installation and setup](#installation-and-setup)
- [Running the application](#running-the-application)
- [Docker Compose](#docker-compose)
- [API documentation](#api-documentation)
- [API design](#api-design)
- [Architecture](#architecture)
- [Domain model](#domain-model)
- [Design concept](#design-concept)
- [Testing](#testing)
- [Database migrations](#database-migrations)
- [Known implementation considerations](#known-implementation-considerations)

## Features

- User registration and login.
- Password hashing with Argon2.
- JWT-based authentication.
- Role-aware authorization (`user` and `admin`).
- Public auction browsing with status and maximum-price filters.
- Pagination with deterministic sorting.
- Auction creation, update, and deletion.
- Bid placement and bid history per auction.
- Highest-bid and winner information for auction details.
- A personal view of auctions the current user has bid on, including whether the user is leading, outbid, won, or lost.
- Personal watchlists.
- Request validation and DTO-based response serialization.
- Swagger/OpenAPI documentation.
- Unit and integration/end-to-end tests with Vitest.

## Technology stack and dependencies

### Runtime dependencies

| Dependency | Purpose |
|---|---|
| `@nestjs/common` | NestJS decorators, exceptions, guards, pipes, and core abstractions |
| `@nestjs/core` | NestJS application runtime and dependency injection |
| `@nestjs/platform-express` | Express HTTP adapter |
| `@nestjs/config` | Environment configuration |
| `@nestjs/jwt` | JWT creation and verification |
| `@nestjs/typeorm` | TypeORM integration for NestJS |
| `typeorm` | ORM, entities, repositories, and query builder |
| `pg` | PostgreSQL database driver |
| `argon2` | Password hashing and verification |
| `class-transformer` | DTO transformation and response serialization |
| `class-validator` | Request DTO validation |
| `@nestjs/swagger` | OpenAPI generation and Swagger UI |
| `@nestjs/mapped-types` | DTO composition using helpers such as `PickType` and `PartialType` |
| `reflect-metadata` | Decorator metadata required by NestJS and TypeORM |
| `rxjs` | Reactive primitives used by the NestJS ecosystem |

### Development dependencies

| Dependency | Purpose |
|---|---|
| `@nestjs/cli` | Build and run NestJS applications |
| `@nestjs/schematics` | NestJS code-generation schematics |
| `@nestjs/testing` | NestJS testing utilities |
| `vitest` | Unit and integration test runner |
| `@vitest/coverage-v8` | Test coverage reporting |
| `supertest` | HTTP endpoint testing |
| `typescript` | TypeScript compiler |
| `vite` | Tooling used by Vitest |
| `oxlint` and `oxlint-tsgolint` | Linting and type-aware linting |
| `prettier` | Code formatting |
| `@types/express`, `@types/node`, `@types/supertest` | TypeScript type definitions |
| `source-map-support` | Source-map support for debugging |
| `@nestjs/mau` | NestJS package included in the project's development dependencies |

The exact version ranges are maintained in `package.json` and the resolved dependency tree is recorded in `package-lock.json`.

## Prerequisites

- Node.js **24 or later** is recommended. The project targets ES2023 and uses `process.loadEnvFile()` in its TypeORM data-source configuration.
- npm.
- PostgreSQL 18, or Docker with Docker Compose.
- Git (optional, for cloning the repository).

Check your installed versions:

```bash
node --version
npm --version
```

## Installation and setup

### 1. Clone the repository

```bash
git clone <repository-url>
cd recap-project3-retro-bid
```

If you already have the project source, open a terminal in the project root.

### 2. Install dependencies

```bash
npm ci
```

Use `npm install` if you intentionally want to update the lockfile or if it is not available.

### 3. Configure environment variables

Create a local `.env` file from the example:

```bash
cp .env.example .env
```

Use the following values as a starting point for a local PostgreSQL instance:

```dotenv
JWT_SECRET=replace-this-with-a-long-random-secret
NODE_ENV=development
PORT=3000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/retrobid
MIGRATIONS_DATABASE_URL=postgres://postgres:postgres@localhost:5434/retrobid
```

Generate a strong JWT secret rather than using the placeholder. For example, on macOS or Linux:

```bash
openssl rand -base64 32
```

Keep `.env` private. It should not be committed to version control.

### 4. Start PostgreSQL

If PostgreSQL is already installed locally, create the `retrobid` database and ensure the server is running. Alternatively, start the development database with Docker Compose:

```bash
docker compose up -d db
```

The Compose database listens on `localhost:5432`. The application creates or updates the schema automatically when `NODE_ENV` is not `production`.

### 5. Start the development server

```bash
npm run start:dev
```

The API listens on port `3000` by default. Set `PORT` in the environment to use another port.

## Running the application

| Command | Description |
|---|---|
| `npm run start:dev` | Start NestJS in watch mode |
| `npm run start` | Start the application normally |
| `npm run build` | Compile the application into `dist/` |
| `npm run start:prod` | Run the compiled application |
| `npm run check` | Run the TypeScript compiler without emitting files |
| `npm run lint` | Run Oxlint |
| `npm run format` | Format TypeScript files under `src/` and `test/` |

For a production-style local run:

```bash
npm run build
npm run start:prod
```

## Docker Compose

The repository's `compose.yml` defines PostgreSQL databases, the application image, a watch-mode development service, and an optional pgAdmin service. Compose profiles control the optional services.

### Start only the development database

```bash
docker compose up -d db
docker compose logs -f db
docker compose stop db
```

### Run the application in watch mode

This builds the development image, starts PostgreSQL, and runs the NestJS watcher on `http://localhost:4000`.

```bash
docker compose --profile watch up --build
```

The `watch` profile syncs changes under `src/` into the container. Stop it with `Ctrl+C`, or run:

```bash
docker compose --profile watch down
```

### Run the production container

The production profile starts PostgreSQL on the internal Compose network, runs migrations, and exposes the API on `http://localhost:4000`.

```bash
docker compose --profile prod up --build
```

Run it in the background and inspect the application logs:

```bash
docker compose --profile prod up --build -d
docker compose logs -f app
```

Stop the production stack while preserving the PostgreSQL volume:

```bash
docker compose --profile prod down
```

To remove the persisted development database volume as well, use `-v`:

```bash
docker compose down -v
```

### Start pgAdmin

pgAdmin is available at `http://localhost:5050` with the development credentials configured in `compose.yml`:

```bash
docker compose --profile tools up -d
```

Stop the tools profile with:

```bash
docker compose --profile tools down
```

### Useful Compose commands

```bash
# Validate the rendered Compose configuration
docker compose config

# List services and their status
docker compose ps

# Follow logs for one service
docker compose logs -f app-dev

# Rebuild without using cached layers
docker compose --profile watch build --no-cache
```

The default development database is persisted in the `db-data` volume. The test database uses port `5433` and temporary storage; it is intended for the E2E test suite.

## API documentation

When `NODE_ENV` is not `production`, Swagger UI is available at:

```text
http://localhost:3000/api
```

The API uses bearer-token authentication. Register or log in to obtain an access token, then use the **Authorize** control in Swagger UI to provide:

```text
Bearer <accessToken>
```

## API design

All endpoints are relative to the API base URL, for example `http://localhost:3000`.

### Authentication

| Method | Endpoint | Authentication | Description | Success |
|---|---|---|---|---|
| `POST` | `/auth/register` | Public | Register a user | `201 Created` |
| `POST` | `/auth/login` | Public | Authenticate and return an access token | `200 OK` |
| `GET` | `/auth/me` | Required | Return the authenticated user's profile | `200 OK` |

Registration accepts a username and password. Passwords are hashed with Argon2 before being stored. Login returns an `accessToken`.

### Auctions

| Method | Endpoint | Authentication | Description | Success |
|---|---|---|---|---|
| `GET` | `/auctions` | Public | Browse auctions with filters and pagination | `200 OK` |
| `GET` | `/auctions/my-bids` | Required | List auctions the current user has bid on | `200 OK` |
| `GET` | `/auctions/:id` | Public | Get auction details, bid count, highest bid, and winner information when available | `200 OK` |
| `POST` | `/auctions` | Required | Create an auction for the authenticated seller | `201 Created` |
| `PATCH` | `/auctions/:id` | Required | Update an auction, subject to ownership and auction-state rules | `200 OK` |
| `DELETE` | `/auctions/:id` | Required | Delete an auction, subject to role and auction-state rules | `200 OK` |
| `GET` | `/auctions/:id/bids` | Public | List bids for an auction | `200 OK` |
| `POST` | `/auctions/:id/bids` | Required | Place a bid on an auction | `201 Created` |

#### Auction listing query parameters

`GET /auctions` supports:

| Parameter | Type | Description |
|---|---|---|
| `status` | `open` or `closed` | Filter by whether the auction end date is in the future or has passed |
| `maxPriceInCents` | number | Maximum current price |
| `page` | integer | Page number; defaults to `1` |
| `limit` | integer | Page size; defaults to `10`, maximum `100` |

The listing response uses a paginated structure:

```json
{
  "data": [],
  "meta": {
    "total": 0,
    "page": 1,
    "limit": 10,
    "totalPages": 0
  }
}
```

Auctions are ordered by their end date, with the auction ID as a secondary sort key to make ordering deterministic when end dates are equal.

#### Auction rules

- An auction is open while its `endsAt` date is in the future; otherwise it is closed.
- Only the seller can update their auction.
- An auction cannot be updated after it ends or after bids have been placed.
- A regular user can delete only their own eligible auction.
- An admin can delete another user's auction, including an auction with bids.
- A seller cannot bid on their own auction.
- A bid must meet the starting price and be greater than the current highest bid.
- The current user's auction participation status is represented as `leading`, `outbid`, `won`, or `lost`.

### Watchlist

| Method | Endpoint | Authentication | Description | Success |
|---|---|---|---|---|
| `POST` | `/watchlist` | Required | Add an auction to the current user's watchlist | `201 Created` |
| `GET` | `/watchlist` | Required | List the current user's watched auctions | `200 OK` |
| `DELETE` | `/watchlist/:id` | Required | Remove an auction from the current user's watchlist | `200 OK` |

The `POST /watchlist` request body contains an auction ID:

```json
{
  "auctionId": "auction-uuid"
}
```

Watchlist items expose selected auction details: `id`, `title`, `currentPriceInCents`, and `status`.

### Common HTTP errors

| Status | Meaning |
|---|---|
| `400 Bad Request` | Invalid request data or invalid UUID |
| `401 Unauthorized` | Missing or invalid access token |
| `403 Forbidden` | Authenticated user is not allowed to perform the action |
| `404 Not Found` | Requested user, auction, or watchlist entry was not found |
| `409 Conflict` | Business rule conflict, such as a duplicate username or invalid bid |

## Architecture

The project follows a **modular NestJS architecture**. Features are separated into modules, with controllers handling HTTP concerns, services implementing application logic, DTOs defining request/response shapes, and TypeORM entities representing persisted domain data.

```mermaid
flowchart TD
    Client[HTTP Client / Swagger UI]
    Guards[Global JWT Auth Guard and Roles Guard]
    Controllers[Feature Controllers]
    Services[Feature Services]
    Repositories[TypeORM Repositories]
    DB[(PostgreSQL via pg)]

    Client --> Guards
    Guards --> Controllers
    Controllers --> Services
    Services --> Repositories
    Repositories --> DB

    subgraph Features
      Auth[Auth Module]
      Users[Users Module]
      Auctions[Auctions Module]
      Bids[Bids Module]
      Watchlist[Watchlist Module]
    end

    Controllers --- Auth
    Controllers --- Auctions
    Controllers --- Watchlist
    Services --- Users
    Services --- Bids
```

### Module responsibilities

| Module | Responsibility |
|---|---|
| `AuthModule` | Registration, login, JWT generation, and global authentication/role guards |
| `UsersModule` | User persistence, lookup, and role management |
| `AuctionsModule` | Auction creation, listing, filtering, updates, deletion, bidding orchestration, and user auction summaries |
| `BidsModule` | Bid persistence, bid history, highest-bid queries, and bid counts |
| `WatchlistModule` | Add, list, and remove auctions in a user's watchlist |

### Request lifecycle

1. A client sends an HTTP request.
2. The global `AuthGuard` checks the bearer token unless the endpoint is marked public.
3. The global `RolesGuard` checks role metadata when an endpoint declares required roles.
4. NestJS routes the request to the relevant controller.
5. DTO validation and transformation validate incoming request data.
6. The controller delegates business operations to a service.
7. Services use injected TypeORM repositories or other feature services.
8. Entities are transformed into response DTOs using the shared `toDto()` helper and `class-transformer`.

### Shared infrastructure

- `src/decorators/` contains `@CurrentUser()`, `@Public()`, and role metadata decorators.
- `src/common/dto/` contains pagination and auction query DTOs.
- `src/common/utils/transform.util.ts` centralizes response DTO conversion.
- `src/openapi.ts` configures the OpenAPI document.
- `src/data-source.ts` configures the TypeORM CLI data source for migrations.

## Domain model

The main persisted entities are `User`, `Auction`, and `Bid`. The watchlist is currently represented by a many-to-many relationship between `User` and `Auction`.

```mermaid
erDiagram
    USER ||--o{ AUCTION : sells
    USER ||--o{ BID : places
    AUCTION ||--o{ BID : receives
    USER }o--o{ AUCTION : watches

    USER {
      uuid id PK
      string username UK
      string passwordHash
      string role
    }

    AUCTION {
      uuid id PK
      string title
      string description
      int startingPriceInCents
      int currentPriceInCents
      datetime endsAt
      datetime createdAt
      datetime updatedAt
      uuid sellerId FK
    }

    BID {
      uuid id PK
      int amountInCents
      datetime createdAt
      uuid bidderId FK
      uuid auctionId FK
    }
```

### Entity relationships

- A user can sell many auctions; each auction has one seller.
- A user can place many bids; each bid has one bidder.
- An auction can receive many bids; each bid belongs to one auction.
- A user can watch many auctions, and an auction can be watched by many users.
- Deleting a user or auction cascades to related records where configured by the entity relationships.

### Money representation

Prices and bids are stored as integer cents (`startingPriceInCents`, `currentPriceInCents`, and `amountInCents`) to avoid floating-point rounding problems with currency values.

## Design concept

**Retro Bid** is designed around a straightforward auction lifecycle:

1. **Discover** — visitors browse active and closed auctions, filter by status or maximum current price, and navigate results using pagination.
2. **List** — an authenticated user creates an auction with a title, description, starting price, and end date.
3. **Bid** — authenticated users place bids while an auction is open. The seller cannot bid on their own auction.
4. **Track** — users can see auctions they have participated in and whether they are currently leading or have been outbid.
5. **Watch** — users save auctions to a personal watchlist and can revisit their current price and status.
6. **Close** — once the end date passes, the auction is closed and the highest bidder is identified as the winner when a bid exists.

The design separates marketplace concerns (auctions), bidding activity (bids), identity and access (users/authentication), and personal tracking (watchlist). This keeps each feature focused and provides room for future additions such as notifications, payment processing, image uploads, and a frontend client.

## Testing

The project uses Vitest for unit and integration tests, and Supertest for HTTP-level tests.

Run the test suites:

```bash
# Unit and service integration tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov

# End-to-end HTTP tests
npm run test:e2e
```

The end-to-end Vitest configuration uses the temporary PostgreSQL test database from Compose (`localhost:5433/retrobid_test`) and a test JWT secret. Start it before running E2E tests:

```bash
docker compose up -d db-test
npm run test:e2e
```

The tests cover authentication, auction operations, bidding, watchlists, and OpenAPI behavior.

## Database migrations

The application module configures TypeORM with `synchronize: true` outside production. In production, schema synchronization is disabled and migrations run automatically. The TypeORM CLI data source is configured separately in `src/data-source.ts` and loads migration files from `dist/migrations/*.js`.

The package scripts include:

```bash
# Generate a migration (builds the project first)
npm run migration:generate -- src/migrations/DescribeYourChange

# Run migrations
npm run migration:run

# Revert the latest migration
npm run migration:revert
```

For a production deployment, prefer version-controlled migrations and disable schema synchronization. Do not rely on `synchronize: true` to manage a production database.

## Known implementation considerations

These are observations from the current source, not claims that the behaviors have already been fixed:

1. **Watchlist duplicate handling:** the current service loads the user's watchlist, pushes the auction, and saves the user. The current implementation does not explicitly make repeated additions idempotent. If adding the same auction twice must keep one entry, add an existence check and/or enforce the uniqueness of the user-auction pair at the database level, with conflict-safe insertion.
2. **Bid transaction boundary:** bid placement conditionally updates the auction's current price, then saves the auction and creates the bid. These persistence operations are not currently wrapped in one transaction. A transaction would ensure the price update and bid record succeed or fail together.
3. **Maximum-price query validation:** `AuctionQueryDto.maxPriceInCents` has Swagger metadata but does not currently have class-validator decorators or a numeric transform. With the global validation pipe configured to whitelist properties, add validation decorators and `@Type(() => Number)` so the query parameter is reliably accepted and validated.
4. **User response ID type:** the `User` entity uses a UUID string, while `UserResponseDto.id` is currently declared as a number. The DTO type should match the entity and actual API value (`string`).
5. **OpenAPI description:** the current OpenAPI description still mentions chats and users; update it to describe the Retro Bid auction API.
6. **Direct TypeORM dependency:** the source imports `typeorm` directly, but `package.json` does not declare `typeorm` as a direct dependency. Add it explicitly and keep its version compatible with `@nestjs/typeorm`; do not rely on it being present only through a peer or transitive dependency.

These points are useful follow-up improvements, but they do not prevent the README from describing the current project structure and intended API.

## License

The package is currently marked as `UNLICENSED` in `package.json`.
