# WoodzyHome frontend and RTK Query refactor

## Audit and plan

The previous refactor left the only RTK Query endpoint in autocomplete. Session and cart buttons called server actions directly. Server-rendered account overview was rebuilt when revisiting and requested orders twice with two page sizes. Public catalog and SEO already use the Django read layer and caching. Existing address, order, checkout, payment, favorites, recovery and admin forms are server actions with server-side validation. The authentication boundary is host-only HttpOnly Next cookies, while Django receives a JWT bearer token on server-to-server requests.

The refactor will keep SSR for public pages and native server forms. It will unify browser requests in one RTK Query API, isolate feature endpoint definitions, and move the dashboard overview into a cacheable, verified-session-only feature. The dashboard will consume the count from its existing paginated order response. Django contracts, checkout authority, and native forms remain in place.

## Architecture delivered

- `frontend/src/infrastructure/api/base-api.ts` defines the only `createApi` per runtime and normalizes HTTP, malformed responses, network failures and common authorization or validation errors. Browser reads use the same-origin Next BFF, which keeps Django credentials on the server. The adapter invokes the existing typed server actions for session and cart mutations.
- `features/auth`, `features/cart`, `features/search` and `features/dashboard` own their RTK Query endpoint definitions and interactive UI. The Redux composition root wires reducers and middleware once. The auth slice holds the verified user summary. Untracked RTK mutations carry opaque short-lived credential handles. Only the adapter retrieves the input, once. Passwords and JWT values stay out of Redux actions, cache and browser storage. Logout and account changes reset the RTK data. Initial verification remains deduplicated and verification on window visibility is limited to signed-in sessions. The periodic timer was removed.
- `features/products`, `features/categories` and `features/favorites` now own cards, gallery, category navigation and favorite controls. `shared/ui` owns feature-agnostic primitives and compositions including linked buttons, pictures, breadcrumbs, section headings, panels and data tables. Routes compose these with the existing CSS tokens, RTL, and responsive layout.
- SSR remains the read boundary for public catalog, product and category detail, recommendation feeds, filters, search results, and SEO. Existing Next forms and server-side code serve favorites, profile/address CRUD, orders, checkout, payments, recovery, and admin operations. These forms retain server validation and redirect semantics. They do not add a second browser HTTP client. User-specific product view tracking and uncached transactional reads keep their prior semantics.
- The dashboard BFF checks for an access cookie before contacting Django, queries independent resources concurrently and returns private, uncached HTTP responses. It loads only on an authenticated dashboard subscription. Verification binds the response profile ID to the subscribed account. Failed individual panels report unavailable data and retain the successful panels.

## Verified endpoint mapping and cache policy

| Feature | Existing Django contracts | Data policy |
| --- | --- | --- |
| Session | `auth/login/`, `auth/register/`, `auth/me/`, `auth/token/refresh/`, `auth/logout/` | Typed Next server actions through RTK mutations without retained results. Django rotates and revokes tokens. |
| Search and catalog | `search/suggestions/`, `search/products/`, recent/popular search, `products/` and detail, most-viewed, best-selling, most-favorited, best-discounts, popular and recommendation feeds | Autocomplete retains unused queries for 30 seconds. Lists and SEO keep existing Next server caching. Private tracking and cart/order reads remain uncached at the transport. |
| Categories and SEO | `categories/`, detail, children and suggested categories, product listing with category filter, `seo/site/` | Existing SSR metadata and public listing behavior. |
| Cart and checkout | `cart/`, `cart/items/`, item patch and delete, `cart/merge-item/`, `addresses/`, `orders/`, `payments/initiate/` and payment status | Guest cart uses local quantities and optional labeled price estimates. The authoritative cart totals, checkout prices and stock come from Django. Merge uses the existing atomic previous-phase contract. |
| Dashboard | `dashboard/overview/`, `orders/?page_size=5`, `payments/?page_size=5`, `addresses/?page_size=5`, dashboard favorites, notifications, searches and views | One RTK query keyed by account and mutation revision. Unused entries are retained for 45 seconds. This is cache retention. A mounted view updates after known invalidations, on retry, or when a new revision is requested. |
| Orders, addresses and favorites | Existing private list, detail and mutation routes, including cancellation and favorite status | Native server forms bump the dashboard revision on successful changes. The dashboard does not duplicate the order listing request to retrieve a count. |

No Django APIs or serializers were changed in this iteration. A production deployment on an earlier backend revision still needs the previous release's existing staff-profile and cart-merge contracts. A real gateway and carrier tracking or notification write APIs remain outside the verified contracts. Payment verification is server-owned. Guest estimates may be absent for cart items saved by older storefront builds until current pricing is confirmed.

## Changed areas

- Added `app/api/dashboard/route.ts`, the dashboard feature contracts/API/UI, the shared RTK base and credential handoff, feature-owned auth/cart/search modules, shared UI primitives, dashboard mutation revision, and focused browser and unit coverage.
- Relocated auth, cart and autocomplete UI from the general components directory. Replaced the search-only API with endpoint injection. Split the former interactive component into category directory and product gallery, and extracted catalog cards and favorite controls from the storefront shell.
- Updated the Next store/provider, dashboard route composition, typed private API, native mutation revision handling, product detail price estimate and independent admin preparation/imports. No production deployment or configuration files were changed.

## Measured request behavior

A Chromium comparison used the prior production build and the refactored production build on separate local ports. Both builds used the same isolated Django and PostgreSQL fixture. The measurement counted dashboard, order, payment and address GET requests in Gunicorn access logs from login submission until dashboard panels rendered and the browser was idle.

| Same login-to-dashboard flow | Previous build | Refactored build |
| --- | ---: | ---: |
| Dashboard-related upstream GETs | 27 | 8 |
| Order-list GETs within those reads | 6 | 1 |

The old view fetched nine resources per server render, including two order queries with different page sizes. In the measured flow, repeated server rendering multiplied these reads. The new view starts one authenticated browser subscription and loads eight Django resources once. These are local request counts for a single comparable flow. Latency, throughput and production-traffic improvements were not benchmarked.

## Design rationale and remaining limits

The API adapter owns transport and error normalization. Features own endpoint definitions and policies. Pure storage validation and redirect logic can be tested without the network. Generic view components take data and actions as inputs and have no runtime dependencies on feature services. The admin continues to consume shared source through its independent build.

The dashboard aggregates a fixed overview and its existing bounded previews. Detail views and pagination continue to use the existing Django endpoints. The dashboard has no polling. New data changed outside this browser becomes visible after cache eviction, a known invalidation, or a new session. The stock and price checks that authorize checkout still run in Django. Real payment provider acceptance and live production infrastructure remain separate from this local validation.

## Final validation

| Command or check | Result |
| --- | --- |
| Storefront and admin `npm run lint`, `npm run typecheck`, `npm run build` | Passed on both final source copies. |
| `node --test frontend/tests/{redirect-path,credentials,guest-cart-storage}.test.mjs` | 4 passed. Covers safe redirects, one-time credential handoff, and guest cart backward compatibility. |
| Storefront `npm test` with independent production builds, Chromium and isolated Django | 41 passed, 0 failed, 0 skipped. Includes no guest dashboard traffic, a private HTTP 401, reuse after client navigation, refresh after a successful profile mutation, logout, SSR SEO, and guest cart and checkout compatibility. |
| Django `manage.py test --keepdb --noinput` on PostgreSQL 17.12 with C.UTF-8 | 135 passed. |
| Django system check, migration consistency, and OpenAPI validation | Passed. No model changes detected. |

The final before/after rerun reproduced 27 versus 8 dashboard-related Django reads and 6 versus 1 order-list reads. The demo gateway was exercised only against isolated test data. Production traffic and services were untouched.
