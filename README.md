 <div align="center">

# IdemVault

### Deterministic Idempotent Transaction Processing System

**A full-stack transaction processing system designed to prevent duplicate sequential transactions and protect account balances during concurrent updates.**

[![Java](https://img.shields.io/badge/Java-17-orange?logo=openjdk)](https://www.oracle.com/java/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.9-6DB33F?logo=springboot)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis)](https://redis.io/)

[Repository](https://github.com/riyawasthi5/IdemVault)

</div>

---

## Overview

IdemVault is a full-stack transaction processing application built using Java, Spring Boot, React, PostgreSQL, and Redis.

It addresses two important problems in transaction systems:

- **Duplicate transaction execution:** A client may retry a request after a timeout, potentially causing the same debit or credit to execute more than once.
- **Concurrent balance updates:** Multiple transactions targeting the same account can create race conditions if balance updates are not properly synchronized.

IdemVault uses Redis-based idempotency response caching to handle sequential retries and PostgreSQL pessimistic row-level locking to serialize concurrent balance updates.

The application includes a React dashboard connected to the backend APIs.

## Key Features

- **Account Management:** Create accounts with an opening balance and retrieve account balances.
- **DEBIT and CREDIT Transactions:** Process financial transactions using REST APIs.
- **Idempotency Handling:** Require a unique `Idempotency-Key` header for transaction requests.
- **Redis Response Caching:** Cache evaluated transaction responses for 24 hours.
- **Concurrent Update Protection:** Use PostgreSQL pessimistic write locking during balance updates.
- **Insufficient Balance Validation:** Reject debit requests when the available balance is insufficient.
- **Transaction Persistence:** Store transaction records and signed journal entries in PostgreSQL.
- **Database Migrations:** Manage database schema changes using Flyway.
- **API Documentation:** Provide interactive API documentation through Swagger UI.
- **React Dashboard:** Interact with accounts, payments, balances, and transaction results through a frontend.
- **Safe Sequential Retries:** Reuse the same idempotency key when retrying a previously submitted payment.

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] -->|REST API Request| B[Spring Boot Backend]

    B --> C[Transaction Controller]
    C --> D[Idempotency Service]

    D --> E{Redis Cache}

    E -->|Cache Hit| F[Return Cached Response]
    E -->|Cache Miss| G[Transaction Service]

    G --> H[PostgreSQL]
    H --> I[Pessimistic Row-Level Lock]
    I --> J[Validate Available Balance]

    J -->|Insufficient Balance| K[Return FAILED Response]
    J -->|Valid Transaction| L[Update Account Balance]

    L --> M[Save BankTransaction]
    M --> N[Save BankEntry]

    G --> O[Transaction Commit]
    O --> P[Cache Response in Redis]
    P --> Q[Return Transaction Response]
```

## How It Works

### 1. Transaction Request

The React frontend generates a UUID-based `Idempotency-Key` for each new payment instruction.

The key is sent with the transaction request:

```http
POST /transactions
Idempotency-Key: payment-unique-001
Content-Type: application/json
```

### 2. Idempotency Check

The backend checks Redis for an existing response associated with the supplied key.

- **Cache hit:** Return the previously cached response without executing the transaction again.
- **Cache miss:** Continue to transaction processing.

### 3. Balance Locking

The transaction service executes inside a Spring `@Transactional` boundary.

It acquires a PostgreSQL pessimistic write lock on the target account row before checking or modifying the balance.

This serializes competing balance updates for the same account.

### 4. Transaction Validation

For a DEBIT transaction, the system checks whether the account has sufficient funds.

- If sufficient, the balance is updated.
- If insufficient, the transaction returns a `FAILED` business status without writing transaction or journal-entry records.

### 5. Database Persistence

For valid transactions:

- Update the account balance.
- Save the transaction record in `BankTransaction`.
- Save a signed journal entry in `BankEntry`.

DEBIT entries use negative amounts, while CREDIT entries use positive amounts.

### 6. Response Caching

After the database transaction commits, the backend stores the evaluated response in Redis with a 24-hour expiration.

A sequential retry with the same key receives the original response.

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Java 17, Spring Boot 3.5.9 |
| REST API | Spring Web, Spring Validation |
| Persistence | Spring Data JPA, Hibernate |
| Database | PostgreSQL 15 |
| Database Migration | Flyway |
| Concurrency Control | PostgreSQL Pessimistic Locking |
| Idempotency Cache | Redis 7, Spring Data Redis |
| API Documentation | SpringDoc OpenAPI, Swagger UI |
| Frontend | React 18, Vite 6 |
| Styling | Tailwind CSS 3 |
| Routing | React Router 6 |
| HTTP Client | Axios |
| UI Libraries | Lucide React, Recharts, React Hot Toast |
| Infrastructure | Docker Compose |
| Build Tool | Maven Wrapper |

## Project Structure

```text
IdemVault/
│
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── dev/gabriel/idempotent_payment_gateway/
│   │   │       ├── controller/
│   │   │       ├── service/
│   │   │       ├── repository/
│   │   │       ├── model/
│   │   │       │   ├── dtos/
│   │   │       │   └── entities/
│   │   │       └── ...
│   │   │
│   │   └── resources/
│   │       ├── db/migration/
│   │       └── application.yml
│   │
│   └── test/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml
├── stress_test.js
├── mvnw
├── mvnw.cmd
├── pom.xml
└── README.md
```

## Getting Started

### Prerequisites

Install the following before running the application:

- Java JDK 17 or later
- Docker Desktop with Docker Compose
- Node.js 18 or later
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/riyawasthi5/IdemVault.git
cd IdemVault
```

### 2. Start PostgreSQL and Redis

From the project root:

```bash
docker compose up -d
```

This starts the database and Redis services defined in the Docker Compose configuration.

### 3. Start the Backend

Open a terminal in the project root:

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--server.port=8081"
```

The backend will run on:

```text
http://localhost:8081
```

### 4. Start the Frontend

Open a second terminal:

```powershell
cd frontend
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

Open the frontend:

```text
http://localhost:5173
```

### 5. Access API Documentation

Swagger UI:

```text
http://localhost:8081/swagger-ui/index.html
```

OpenAPI specification:

```text
http://localhost:8081/v3/api-docs
```

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| POST | `/accounts` | Create a new account |
| GET | `/accounts/{id}/balance` | Retrieve an account balance |
| POST | `/transactions` | Process a DEBIT or CREDIT transaction |

### Transaction Request Requirements

The transaction endpoint requires:

```http
Idempotency-Key: unique-request-key
```

The key identifies the transaction request and is used to retrieve a previously cached response on a sequential retry.

### HTTP Response Behavior

| Scenario | HTTP Status | Business Status |
|---|---:|---|
| First successful transaction | 201 Created | COMPLETED |
| Sequential replay of successful transaction | 200 OK | Original cached status |
| First insufficient-funds evaluation | 201 Created | FAILED |
| Sequential replay of insufficient-funds response | 200 OK | Original cached status |

**Important:** HTTP status and transaction business status are different. Clients should inspect the response's business `status` field to determine whether the transaction completed.

## Testing and Verification

The following scenarios have been manually verified against running PostgreSQL, Redis, and Spring Boot instances.

| Test Scenario | Expected Result | Verified Result |
|---|---|---|
| Create account with opening balance of 1000 | Account created | Passed |
| Debit 100 | Balance becomes 900 | Passed |
| Replay the same request with the same key | No second debit | Passed |
| Retrieve account balance | Balance remains 900 | Passed |
| Debit 2000 from balance 900 | Insufficient funds | Passed |
| Check balance after failed debit | Balance remains 900 | Passed |

### Automated Testing

The project currently includes the default Spring Boot `contextLoads()` test.

A comprehensive automated integration test suite for idempotency and concurrent transaction scenarios is still pending.

### Load Testing

The repository includes `stress_test.js`, a k6 script designed to exercise concurrent debit requests.

The script currently targets port `8080`; update its target to `8081` when testing against the backend configuration described above.

## Current Limitations

IdemVault demonstrates important transaction-processing concepts, but it is not yet a production-ready payment system.

Known limitations include:

1. **Concurrent duplicate requests:** Redis cache lookup and save are separate operations. Two simultaneous requests with the same new key can both miss the cache and execute.
2. **Database and cache consistency:** A failure after the PostgreSQL commit but before the Redis cache write can leave a committed transaction without a cached response.
3. **No payload fingerprinting:** Reusing an idempotency key with a different request payload is not detected.
4. **No authentication or authorization:** API endpoints are currently unauthenticated.
5. **Limited read APIs:** Dedicated transaction-history and account-list endpoints are not implemented.
6. **Monetary precision:** Database columns use whole-unit `DECIMAL(19, 0)` without currency codes, while DTO validation allows decimal amounts.
7. **Exception handling:** Missing accounts currently raise `IllegalArgumentException`, which can result in an HTTP 500 response instead of HTTP 404.
8. **Limited automated coverage:** Concurrency, replay, and failure scenarios need dedicated integration tests.

## Future Improvements

- Implement database-backed idempotency records with a unique constraint.
- Make idempotency handling atomic with transaction processing.
- Introduce Redis atomic in-flight locking using `SET NX PX`.
- Store a SHA-256 request payload fingerprint and reject mismatched key reuse with HTTP 422.
- Add automated integration tests using Testcontainers.
- Add concurrent transaction and duplicate-request stress tests.
- Implement paginated transaction-history and account-list APIs.
- Add centralized exception handling using `@RestControllerAdvice`.
- Implement authentication, authorization, and appropriate CORS configuration.
- Improve monetary precision and introduce currency support.

## Project Objective

IdemVault was developed to explore practical backend engineering concepts involved in reliable transaction processing, including:

- REST API design
- Database transaction management
- Idempotency and retry handling
- Redis caching
- PostgreSQL concurrency control
- Pessimistic locking
- Persistent transaction records
- Full-stack application integration

---

<div align="center">

**IdemVault — Building more reliable transaction workflows.**

</div>