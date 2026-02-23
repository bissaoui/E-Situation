# Security Controls (OWASP)

This app currently has client-side UI only. The controls below define what is implemented now and what must be enforced on the backend.

## Implemented in this project

- Input sanitization for login form fields (`email`, `password`) via `InputSecurity`.
- Frontend validation before submit:
  - Email format validation.
  - Password strength validation (min 8 chars, upper/lower/digit).
  - Submit button is disabled until input is valid.
- URL sanitization helper that only accepts valid `https` URLs.

## Required on backend/API (must be implemented server-side)

- Rate limiting on every API endpoint (per IP/user/token and endpoint-specific limits).
- Parameterized queries / prepared statements for all DB operations.
- API keys and secrets from environment/secret manager only (never hardcoded).
- Server-side validation and sanitization for all incoming data (do not trust client validation).

## Secret Management

- Do not commit `.env`, keys, or credentials.
- Use CI/CD secret stores or platform secret managers.
- Rotate secrets regularly and on exposure.
