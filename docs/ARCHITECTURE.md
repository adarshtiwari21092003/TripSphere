# Architecture

```mermaid
flowchart LR
  Browser[Next.js Web] -->|HTTPS / JSON| API[Express Core API]
  API --> DB[(PostgreSQL)]
  API --> Redis[(Redis / BullMQ)]
  API --> Pricing[FastAPI Pricing & Ranking]
  Worker[Background Worker] --> Redis
  Worker --> DB
  API --> Pay[Sandbox Payment Adapter]
  API --> Mail[Mock Email Adapter]
```

Express owns users, properties, room types, daily inventory, holds, reservations, payments and cancellation records. FastAPI is stateless and owns pricing calculations and ranking logic only. PostgreSQL is the authoritative system of record. Redis is transient cache/queue infrastructure and must not become the source of truth.

Booking dates use UTC date-only values and half-open intervals. The inventory-day table is claimed transactionally. Serializable transactions and conditional decrement prevent two concurrent holds from claiming the same remaining unit. The reservation record is the audit trail for booking state.
