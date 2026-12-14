# WoodzyHome admin

Run from the repository with `cd admin-frontend && npm ci`. The prepare step imports shared source from the adjacent storefront directory. Copy `.env.example` to a local environment file and use `npm run dev` for the development server on port 3001. Use `npm run lint`, `npm run typecheck` and `npm run build` before release.

The admin has its own Next runtime and host-only session cookies. A Django-verified staff profile is required. The management endpoints also enforce Django model permissions.

See the [architecture and release runbook](../docs/WOODZYHOME_FRONTEND_ARCHITECTURE.md) for Compose and Nginx commands, TLS prerequisites and the isolated browser test setup.
