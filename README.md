# IdemVault

**Deterministic Idempotent Transaction Processing System**

IdemVault is a full-stack transaction processing application built with Java 17, Spring Boot 3.5.9, React 18, Vite 6, PostgreSQL 15, and Redis 7. It prevents duplicate sequential execution via `Idempotency-Key` response caching in Redis and protects account balances against concurrent write races using PostgreSQL pessimistic row-level locking.

Repository: https://github.com/riyawasthi5/IdemVault

## Overview

Transaction APIs face two common correctness problems. When a client retries a timed-out request, a non-idempotent endpoint can apply the same debit or credit twice. Under PostgreSQL's default `READ COMMITTED` isolation, concurrent debits on the same account can read stale balances and cause lost updates or overdrafts.

IdemVault addresses both inside a single-node backend:

- **Redis 7 response caching:** Every `POST /transactions` request requires an `Idempotency-Key` header. Once evaluated, the response is cached in Redis for 24 hours so repeated sequential requests return the original receipt without modifying PostgreSQL again.
- **PostgreSQL 15 row-level locking:** Inside a `@Transactional` boundary, the target account row is locked using JPA `LockModeType.PESSIMISTIC_WRITE` (`SELECT ... FOR NO KEY UPDATE`), serializing concurrent updates before solvency checks or balance changes.

A React dashboard under `frontend/` connects directly to the real endpoints without mocked data.

## Key Features

- Account creation with an opening balance and point-in-time balance retrieval.
- `DEBIT` and `CREDIT` processing requiring a caller-supplied `Idempotency-Key` header.
- Redis response caching with a 24-hour TTL (`201 Created` initial, `200 OK` replay).
- Pessimistic row-level locking on the account row during balance updates.
- Sufficient-funds checks returning `FAILED` (`insufficient funds`) with no transaction or entry rows written.
- Persistence of transaction records (`BankTransaction`) and signed journal entries (`BankEntry`: negative for `DEBIT`, positive for `CREDIT`).
- Schema versioning via Flyway (`V1__create_tables.sql`) validated by Hibernate (`ddl-auto: validate`).
- Interactive OpenAPI documentation with SpringDoc and Swagger UI.
- React frontend with Dashboard, Create Account, Payments, Balance, and Transactions views.
- Safe frontend retries: generates one UUID key per instruction, locks inputs once submitted, and preserves the same `Idempotency-Key` after timeouts or network errors.
- Explicit **Replay Same Key** and **Start New Payment** controls, `DEBIT` confirmation modal, and side-by-side HTTP vs. business status display.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Java 17, Spring Boot 3.5.9 (Web, Data JPA, Data Redis, Validation) |
| Database | PostgreSQL 15, Flyway |
| Cache | Redis 7 |
| API Docs | SpringDoc OpenAPI 2.3.0 (Swagger UI) |
| Frontend | React 18, Vite 6, Tailwind CSS 3, React Router 6, Axios |
| UI Utilities | Lucide React, Recharts, React Hot Toast |
| Infrastructure | Docker Compose, Maven Wrapper |

## System Architecture

```mermaid
flowchart TB
    UI["React Frontend"] --> Axios["Axios"]
    Axios --> Proxy["Vite Proxy (/api)"]
    Proxy --> API["Spring Boot REST API"]
    API --> TxCtrl["Transaction Controller"]
    API --> AccCtrl["Account Controller"]
    TxCtrl --> Idem["Idempotency Service"]
    Idem <--> Redis[("Redis 7 (24h TTL)")]
    TxCtrl -->|Cache miss| TxSvc["Transaction Service"]
    AccCtrl --> BankAcc
    subgraph PG["PostgreSQL 15"]
        BankAcc[("BankAccount")]
        BankTx[("BankTransaction")]
        BankEnt[("BankEntry")]
    end
    TxSvc -->|Lock row| BankAcc
    TxSvc -->|Save header| BankTx
    TxSvc -->|Save signed entry| BankEnt
```

## How It Works

1. The React frontend generates one UUID `Idempotency-Key` for a new `DEBIT` or `CREDIT` instruction and prompts for confirmation before a `DEBIT`.
2. Axios sends `POST /api/transactions` with the header through the Vite proxy to Spring Boot on port `8081`.
3. `TransactionController` checks Redis through `IdempotencyService`.
   - **Cache hit:** Returns the cached response with `200 OK`; PostgreSQL is untouched.
   - **Cache miss:** Calls `TransactionService.processTransaction` inside `@Transactional`.
4. `TransactionService` acquires a pessimistic write lock (`FOR NO KEY UPDATE`) on the `BankAccount` row.
   - Insufficient-balance `DEBIT` requests return `status: "FAILED"` with `message: "insufficient funds"` and write no transaction or entry rows.
   - Valid requests update `BankAccount.balance`, insert `BankTransaction`, and save `BankEntry` with a signed amount (negative for `DEBIT`, positive for `CREDIT`).
5. After commit, the controller caches the response in Redis (24-hour TTL) and returns `201 Created`.
6. On timeouts or network errors, the frontend keeps the exact same `Idempotency-Key` for safe retry.
7. Account creation and balance queries route through `AccountController` (and `AccountService`) to `BankAccount`.

## Getting Started

### Prerequisites
- JDK 17+
- Docker and Docker Compose
- Node.js 18+ and npm
- Git

### Setup (Windows PowerShell)

Start PostgreSQL 15 and Redis 7:

```powershell
git clone https://github.com/riyawasthi5/IdemVault.git
cd IdemVault
docker compose up -d
```

Start the backend on port `8081`:

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--server.port=8081"
```

Start the frontend in a second terminal:

```powershell
cd frontend
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

### Local URLs
- Frontend: `http://localhost:5173`
- Swagger UI: `http://localhost:8081/swagger-ui/index.html`

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/accounts` | Create an account with `name` and `initialBalance` (`201 Created`). |
| `GET` | `/accounts/{id}/balance` | Fetch the current balance for an account UUID (`200 OK`). |
| `POST` | `/transactions` | Process `DEBIT` or `CREDIT` with required `Idempotency-Key` header (`201` initial, `200` replay). |

Both `COMPLETED` and insufficient-funds `FAILED` results return `HTTP 201` on first evaluation and `HTTP 200` on replay. Clients must check the response `status` field.

## Testing and Verification

### Manually Verified Scenarios
Verified manually against running PostgreSQL, Redis, and Spring Boot instances:

1. Created an account with balance `1000`.
2. Processed a `DEBIT` of `100` (`HTTP 201`, `COMPLETED`, balance `900`).
3. Replayed the same request with the same `Idempotency-Key` (`HTTP 200`, same `transactionId`, balance remained `900`).
4. Confirmed via `GET /accounts/{id}/balance` that balance remained `900`.
5. Attempted a `DEBIT` of `2000` with a new key (`HTTP 201`, `FAILED`, `insufficient funds`, `transactionId: null`).
6. Confirmed the balance remained unchanged at `900`.

### Automated Tests and Load Script
- Only the default Spring Boot `contextLoads()` test currently exists; there is no comprehensive automated test suite.
- `stress_test.js` is a k6 script targeting `http://localhost:8080` with 50 concurrent `DEBIT` requests (distinct keys) for manual row-lock testing.

## Current Limitations

- **Simultaneous duplicate requests:** `IdempotencyService.get` and `save` run outside the database transaction without an atomic `SET NX` lock or database unique constraint, so concurrent requests using the same new key can both execute.
- **Dual-write window:** A failure between PostgreSQL commit and Redis caching leaves a committed transaction uncached.
- **No payload fingerprinting:** Reusing an `Idempotency-Key` with a different payload returns the cached response without detecting the mismatch.
- **No authentication or authorization:** Backend endpoints are unauthenticated and lack CORS configuration (the Vite proxy handles local development).
- **Missing read APIs:** No `GET /transactions` or `GET /accounts` endpoint exists.
- **Monetary precision:** Columns use whole-unit `DECIMAL(19, 0)` without currency codes, though DTO validation allows `0.01`.
- **Exception status mapping:** Missing accounts throw `IllegalArgumentException`, returning `HTTP 500` instead of `404`.

## Future Improvements

- Persist idempotency keys atomically in PostgreSQL (`UNIQUE` constraint) within the same transaction as balance updates, using Redis as a read-through cache.
- Add atomic in-flight locking (`SET NX PX`) to handle simultaneous duplicate keys safely.
- Store a SHA-256 request payload digest and reject key reuse with mismatched payloads (`422`).
- Add paginated `GET /transactions` and `GET /accounts` endpoints and connect them to the React UI.
- Add `@RestControllerAdvice` error mapping (`404` for missing accounts), CORS configuration, and authentication/authorization.
- Migrate monetary columns to `NUMERIC(19, 4)` or minor-unit `BIGINT` with currency codes.
- Add automated Testcontainers integration tests for idempotency and concurrency.
