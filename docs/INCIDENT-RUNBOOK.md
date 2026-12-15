# Incident simulation and RCA runbook

For each exercise, record UTC timestamp, request ID, affected reservation references, expected vs actual inventory, payment provider reference, logs, root cause, corrective action, regression test, and prevention control.

## Double-booking / stale inventory
1. Reproduce using two independent sessions attempting the same room/date range.
2. Inspect InventoryDay and active HELD/CONFIRMED reservations.
3. Confirm transaction isolation and conditional inventory decrements.
4. Add a regression test that asserts aggregate available inventory never becomes negative.
5. Reconcile inventory from authoritative reservation state under a controlled maintenance operation.

## Payment mismatch / provider outage
1. Keep booking unconfirmed while payment outcome is unknown.
2. Query provider state using provider reference and idempotency key.
3. Reconcile provider state; do not blindly retry a non-idempotent charge.
4. Record a provider incident and retry only idempotent status checks.
5. Add a duplicate callback / timeout regression test.

## Cancellation failure
1. Preserve the reservation and payment audit trail.
2. Retry refund reconciliation using the same provider idempotency key.
3. Do not mark a refund successful until provider confirmation.
4. Add a failure-path regression test.

## RCA template
- Impact:
- Timeline:
- Detection:
- Root cause:
- Contributing factors:
- Resolution:
- Regression test:
- Preventive action:
