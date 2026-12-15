# Entity relationship model

```mermaid
erDiagram
 USER ||--o{ RESERVATION : places
 USER ||--o{ PROPERTY : manages
 PROPERTY ||--o{ ROOM_TYPE : offers
 ROOM_TYPE ||--o{ INVENTORY_DAY : stocks
 ROOM_TYPE ||--o{ RESERVATION : booked_as
 RESERVATION ||--o| PAYMENT : paid_by
 RESERVATION ||--o| CANCELLATION : cancelled_by
 USER { string id PK
 string email UK
 string role }
 PROPERTY { string id PK
 string slug UK
 string managerId FK }
 ROOM_TYPE { string id PK
 string propertyId FK
 decimal baseRate }
 INVENTORY_DAY { string id PK
 string roomTypeId FK
 date date
 int available }
 RESERVATION { string id PK
 string reference UK
 string userId FK
 string roomTypeId FK
 date checkIn
 date checkOut
 string status }
 PAYMENT { string id PK
 string reservationId FK
 string idempotencyKey UK
 string status }
```
