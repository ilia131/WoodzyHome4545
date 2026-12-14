# WoodzyHome frontend architecture

## Audit and implementation plan

The App Router uses server-rendered catalog and SEO, Next server actions, and a server-only Django client. The header owned a small Redux Toolkit store for its RTK Query autocomplete cache. There was no shared authentication state or guest cart. The storefront and staff routes shared one Next deployment. Keep server catalog rendering, workspace forms, dashboard data, and Django authorization. Expand the existing RTK Query store into the shared storefront store, add verified cookie-backed authentication, guest cart persistence, checkout and route guards, then build the existing Django-backed admin screens as a separate application.

| Django contract | Integration |
| --- | --- |
| POST auth/login/ with phone and password, GET auth/me/, POST auth/token/refresh/ with refresh, POST auth/logout/ with refresh and bearer | Next server actions. JWT rotation and blacklist stay in Django. |
| POST auth/register/ with phone/password and optional first_name, last_name and email | Confirm password in the form. Verify the account through the login/profile flow. |
| POST auth/password/recovery/ and auth/password/recovery/confirm/ | Existing SMTP-dependent recovery actions. |
| GET cart/, POST cart/items/ with product_id and absolute quantity, PATCH/DELETE cart/items/{id}/ | Authenticated Django cart. No guest cart endpoint, variant contract or atomic merge endpoint. |
| addresses/, orders/, payments/ and dashboard/ | Existing authenticated customer workflows and ownership validation. |
| admin/ management APIs | Existing staff/model permissions and pagination. Staff eligibility is exposed on the caller's private profile only. |

## Runtime layout

- `frontend/src/state/` contains the storefront Redux store, auth lifecycle, typed hooks and guest cart. It also owns the existing RTK Query autocomplete cache, which is reset on logout. The admin runtime instantiates its own store. JWTs remain in host-only HttpOnly cookies with a separate admin namespace. Passwords are passed to server actions and are excluded from Redux state and dispatched action payloads.
- `frontend/src/app/session-actions.ts` verifies the actual Django profile, rotates expired tokens, and revokes refresh tokens through Django logout. Restoration is deduplicated per store. Browsers with Web Locks serialize operations across tabs on the same origin. Next server actions enforce their Origin/Host boundary. Keep the forwarded host correct and avoid wildcard allowed origins.
- The header, search and cart state stay mounted during internal navigation. Public SEO and catalog routes remain server-rendered. Search and catalog filter forms use Next client navigation while keeping URLs shareable. Dedicated login, registration and recovery routes use safe internal redirects. Authenticated content remains protected by account ownership and permission checks in Django.
- The browser stores guest product IDs, titles, slugs and quantities only. Server checkout still uses Django prices, stock and address ownership. A guest can browse, edit quantities and delete items. Checkout directs a guest through `/login?next=/checkout`, then presents the transfer action. Authenticated transfer uses the greater of existing and guest quantities per product. Server-side account locking protects each merge operation and repeating the same transfer cannot add duplicate units. Failed lines stay in the guest cart. No product variants currently exist in the cart API.
- `admin-frontend/` owns its routes, independent navigation and build. Its prepare step copies reusable code from the repository's storefront source into an ignored build directory. It has its own staff login and accepts only a Django-verified staff profile. Django permissions still control individual management APIs. The storefront no longer serves local admin screens.
- Django adds read-only `is_staff` to the caller's `auth/me/` response and `POST cart/merge-item/` using the existing cart request serializer. No schema migration is needed. Existing cart endpoints keep their original semantics. Django still reports real provider integrations as unavailable. Password recovery and newsletter mail require SMTP and a running worker.

## Release sequence

Run this sequence only in an authorized staging or production release window. Preserve the existing API, storefront, certificates and PostgreSQL volumes. Build the two Next applications serially or use a CI-built artifact on the 2 GB host.

1. Back up deployment configuration and retain the previous Django and storefront artifacts. Release the compatible Django backend first through the existing deployment workflow. Confirm `auth/me/` exposes the caller's staff flag and OpenAPI exposes cart merge.
2. Place `admin-frontend/.env.production` using `admin-frontend/.env.example` as a template. Set the server-reachable API base ending in `/api/v1`, the HTTPS media base, and currency matching Django. Leave `WOODZY_TEST_PAYMENTS=0` and `WOODZY_SHOWCASE=0`. The admin image sets `WOODZY_APP=admin`. No new storefront secret is required.
3. From the repository root, run `docker compose -f docker-compose.admin.yml config --quiet`, then `docker compose -f docker-compose.admin.yml build admin-frontend`, then `docker compose -f docker-compose.admin.yml up -d --wait admin-frontend`. Verify `curl --fail http://127.0.0.1:3001/healthz`. The admin service binds loopback only, restarts unless stopped, and has a 384 MiB runtime memory limit. The health check confirms process/config readiness. Separately verify API reachability and role behavior.
4. Verify admin DNS and inspect certificates with `sudo certbot certificates` on the target host. If no admin certificate exists, configure an HTTP server block for that hostname, validate it with `sudo nginx -t`, then obtain a certificate with `sudo certbot certonly --nginx -d admin.woodzyhome.ir`. Install the dedicated `deploy/admin-nginx.conf.example` server blocks for the admin host. Run `sudo nginx -t` before `sudo systemctl reload nginx`. Retain the existing storefront/API server blocks.
5. Build the storefront with `cd frontend && npm ci && npm run lint && npm run typecheck && npm run build`. Cut over via the existing process supervisor while preserving its production environment file. Verify guest checkout, account pages, SEO, storefront logout and authenticated staff access through the real domains. Keep the previous images/builds available so rollback can switch traffic back without reverting the additive API changes.

Run combined Chromium tests from `frontend/` with both apps started, `WOODZY_TEST_URL` and `WOODZY_TEST_ADMIN_URL` set, and the existing staff/customer fixture variables configured. Use an isolated test database and payment test mode.

## Validation and release limits

| Check | Result |
| --- | --- |
| Django against PostgreSQL 17.12 with C.UTF-8, using isolated Redis | 135 passed. New cart merge coverage checks guest rejection, deduplication, quantity precedence and account isolation. |
| Django system check, migration consistency and OpenAPI validation | Passed. Generated OpenAPI contains the new cart merge route and the read-only staff flag. No model migration was generated. |
| Frontend redirect unit tests | 2 passed. Safe checkout links and queries survive. External URLs, normalized network-path redirects and guest-only loops are rejected. |
| Playwright with separate Next production servers and real isolated Django | 40 passed, 0 failed, 0 skipped. Includes guest cart persistence and editing, checkout restart after login, invalid login and registration, rotating and invalid sessions, logout, separate staff authorization and responsive route checks. |
| ESLint, TypeScript and Next production build | Passed for both applications. Admin health endpoint returned HTTP 200 on its independent production server. |
| Admin Compose and live ingress | Compose syntax validated with an isolated environment template. The Docker image and live Nginx/TLS cutover were not exercised. The audit environment's proxy blocked public HTTPS verification for the admin domain. |

No production data, deployment files on the target host, or live services were modified. Real payments still require a certified provider and checkout flow. Delivery email requires configured SMTP and a working Celery worker. The API has no separate carrier-tracking feed. Browsers without Web Locks deduplicate refresh within the current app instance. The production readiness audit still applies to shared infrastructure and payment launch.
