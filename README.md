# Finance Data Processing and Access Control Backend

A submission-ready backend for the internship assignment, focused on clean API design, role-based access control, financial record management, dashboard analytics, validation, and maintainable code structure.

## Quick Review

If you are evaluating this repository quickly, the most relevant checks are:

- Start the API with `npm start`
- Run verification with `npm test`
- Use the seeded admin account to test authenticated flows
- Review [src/app.js](./src/app.js) for composition and [tests/api.test.js](./tests/api.test.js) for behavior coverage
- Read the Role Access Model and Assignment Coverage sections below

## Why This Solution

This project was designed to show backend thinking more than framework usage:

- Clear separation between HTTP handling, services, validation, and database setup
- SQLite-backed persistence with seeded demo users and records
- Token-based authentication with role-enforced authorization
- Purpose-built dashboard aggregation APIs beyond simple CRUD
- Automated API tests covering auth, RBAC, validation, and finance workflows

The stack is intentionally lightweight:

- Runtime: Node.js 24+
- HTTP: native `node:http`
- Database: native `node:sqlite`
- Tests: native `node:test`

This keeps the dependency surface minimal while still delivering a complete backend.

## Features

- User creation and management
- Roles: `viewer`, `analyst`, `admin`
- User status: `active`, `inactive`
- Token-based login and logout
- Role-based access control at the API layer
- Financial record CRUD
- Filtering by `type`, `category`, `fromDate`, `toDate`
- Pagination for record listing
- Dashboard summary API with:
  - total income
  - total expenses
  - net balance
  - category-wise totals
  - recent activity
  - monthly trends
- Input validation and structured error responses
- Seeded demo data for quick evaluation
- Automated end-to-end API tests

## Project Structure

```text
.
|-- src
|   |-- app.js
|   |-- server.js
|   |-- config
|   |   `-- env.js
|   |-- database
|   |   |-- connection.js
|   |   |-- schema.js
|   |   `-- seed.js
|   |-- http
|   |   |-- router.js
|   |   |-- middleware
|   |   |   `-- auth.js
|   |   `-- routes
|   |       |-- auth-routes.js
|   |       |-- dashboard-routes.js
|   |       |-- record-routes.js
|   |       `-- user-routes.js
|   |-- services
|   |   |-- auth-service.js
|   |   |-- dashboard-service.js
|   |   |-- record-service.js
|   |   `-- user-service.js
|   `-- utils
|       |-- errors.js
|       |-- http.js
|       `-- validation.js
|-- tests
|   `-- api.test.js
`-- README.md
```

## Architecture Overview

The application is organized into four layers:

- HTTP layer: request routing, middleware, JSON parsing, and response formatting
- Service layer: authentication, user management, finance records, and dashboard analytics
- Validation and error layer: centralized input validation and consistent API error responses
- Persistence layer: SQLite schema, indexes, startup initialization, and seeded demo data

This structure keeps business rules separate from transport concerns and makes the codebase easier to test and extend.

## Setup

### Requirements

- Node.js `24+`

### Run Locally

```bash
npm start
```

The API starts on:

```text
http://localhost:3000
```

### Development Mode

```bash
npm run dev
```

### Run Tests

```bash
npm test
```

## Demo Credentials

These are seeded automatically on first start:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@finance.local` | `Admin@123` |
| Analyst | `analyst@finance.local` | `Analyst@123` |
| Viewer | `viewer@finance.local` | `Viewer@123` |

## Environment Variables

All configuration is optional.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `DATABASE_PATH` | `data/finance.db` | SQLite database file |
| `SESSION_TTL_HOURS` | `8` | Session token lifetime |
| `BODY_LIMIT_BYTES` | `1048576` | Max JSON body size |
| `SEED_DEMO_DATA` | `true` | Seed demo users and records |

## Authentication

Authentication uses bearer tokens.

1. Login with `POST /api/auth/login`
2. Copy the returned token
3. Send it as:

```http
Authorization: Bearer <token>
```

## Role Access Model

| Endpoint Area | Viewer | Analyst | Admin |
|---|---|---|---|
| Dashboard summary | Yes | Yes | Yes |
| View finance records | No | Yes | Yes |
| Create or update finance records | No | No | Yes |
| View users | No | No | Yes |
| Create or update users | No | No | Yes |

## API Overview

### Health

- `GET /api/health`

### Auth

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/me`

### Users

- `GET /api/users`
- `GET /api/users/:id`
- `POST /api/users`
- `PATCH /api/users/:id`

### Financial Records

- `GET /api/records`
- `GET /api/records/:id`
- `POST /api/records`
- `PATCH /api/records/:id`
- `DELETE /api/records/:id`

### Dashboard

- `GET /api/dashboard/summary`

## Example Requests

### Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@finance.local\",\"password\":\"Admin@123\"}"
```

### Create User

```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d "{\"fullName\":\"Priya Sharma\",\"email\":\"priya@example.com\",\"password\":\"Secure@123\",\"role\":\"viewer\",\"status\":\"active\"}"
```

### List Records With Filters

```bash
curl "http://localhost:3000/api/records?type=expense&fromDate=2026-02-01&toDate=2026-03-31&page=1&pageSize=10" \
  -H "Authorization: Bearer <token>"
```

### Create Record

```bash
curl -X POST http://localhost:3000/api/records \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d "{\"amount\":50000,\"type\":\"income\",\"category\":\"Investments\",\"recordDate\":\"2026-04-01\",\"notes\":\"Bridge funding received\"}"
```

### Dashboard Summary

```bash
curl "http://localhost:3000/api/dashboard/summary?fromDate=2026-01-01&toDate=2026-03-31" \
  -H "Authorization: Bearer <token>"
```

## Sample Response Shape

### `GET /api/dashboard/summary`

```json
{
  "data": {
    "totals": {
      "totalIncome": 658000,
      "totalExpenses": 87000,
      "netBalance": 571000,
      "totalRecords": 7
    },
    "categoryTotals": [
      {
        "category": "Revenue",
        "type": "income",
        "total": 560000
      }
    ],
    "monthlyTrends": [
      {
        "month": "2026-03",
        "totalIncome": 98000,
        "totalExpenses": 27000,
        "netBalance": 71000
      }
    ],
    "recentActivity": [
      {
        "id": "record-id",
        "amount": 15000,
        "type": "expense",
        "category": "Travel",
        "recordDate": "2026-03-29",
        "notes": "Client visit reimbursements",
        "updatedAt": "2026-03-29T09:00:00.000Z",
        "updatedByName": "Admin User"
      }
    ]
  }
}
```

## Validation and Error Handling

The API returns structured JSON errors with appropriate HTTP status codes.

Examples:

- `400` for invalid input
- `401` for missing or invalid authentication
- `403` for role-based permission violations
- `404` for missing resources
- `409` for duplicate user email conflicts

Example error response:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "amount must be a positive number.",
    "details": null
  }
}
```

## Design Notes

- Passwords are hashed using `scrypt`
- Sessions are stored in SQLite as opaque bearer tokens
- User deactivation revokes active sessions
- Password updates revoke active sessions
- The system prevents removing the final active admin
- SQLite indexes are added for common finance filters

## Assumptions

- A viewer can access only dashboard-level information, not raw finance records
- An analyst can read records and view insights, but cannot mutate records or manage users
- An admin has full access to users and finance records
- Monetary values are stored as numeric values rounded to two decimals
- Dates are accepted in `YYYY-MM-DD` format

## Tradeoffs

- I chose built-in Node modules to reduce setup friction and dependency risk for evaluation
- Tokens are persisted server-side instead of using JWTs to keep session invalidation simple
- The implementation uses synchronous SQLite access because the assignment scope is moderate and clarity is prioritized over production-scale throughput

## Verification

Automated tests cover:

- seeded login flows
- RBAC rules
- user creation and update behavior
- finance record validation and CRUD
- dashboard aggregation correctness

Command used:

```bash
npm test
```

## Assignment Coverage

| Assignment Area | Implementation |
|---|---|
| User and role management | User APIs, role assignment, active/inactive status, admin safeguards |
| Financial records management | Full CRUD, filters, pagination, ownership metadata |
| Dashboard summary APIs | Totals, net balance, category totals, recent activity, monthly trends |
| Access control logic | Bearer auth plus role middleware for viewer, analyst, and admin |
| Validation and error handling | Central validators, status codes, structured error payloads |
| Data persistence | SQLite schema with indexes and seeded demo records |
| Documentation | Setup guide, credentials, API overview, examples, design notes |
| Additional thoughtfulness | Automated tests, session invalidation, final active-admin protection |

## Future Improvements

- Refresh token flow
- OpenAPI or Swagger docs
- Audit log trail for all admin actions
- Soft delete support for finance records
- Search across notes and categories
- Rate limiting and request logging

## Submission Notes

This project was built to align directly with the assignment requirements:

- user and role management
- finance record CRUD
- dashboard summary APIs
- access control enforcement
- validation and error handling
- persistent storage
- clean documentation and tests

If needed, I can also extend this with Swagger docs, Docker support, or a deployed demo API.
