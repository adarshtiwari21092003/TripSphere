# Deployment checklist

- Use separate staging and production databases and secrets.
- Generate a unique JWT secret; never deploy the sample credentials.
- Restrict PostgreSQL to private networking; expose only HTTPS ingress.
- Configure trusted origins, rate limits, request IDs and structured log shipping.
- Set up database backups and perform a restore drill before launch.
- Add uptime/readiness monitoring for API and Python service.
- Configure payment provider webhooks with signature verification and idempotency.
- Configure email/maps/inventory providers and document their sandbox/production mode.
- Require GitHub environment approval before production deploy.
- Verify cookie/token storage strategy, CSP, CORS, TLS and dependency scanning.
