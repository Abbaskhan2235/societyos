# SocietyOS

Trusted services. Stronger communities.

A local full-stack website for society-scoped services and voluntary bulk procurement.
The website brief replaces the SRS's PostgreSQL references and native-mobile scope:
React + Vite + JavaScript/JSX + React Router + shared CSS, Express + TypeScript, Prisma's MySQL connector,
and the MySQL-compatible MariaDB service supplied by XAMPP.

The active frontend is **`frontend/`**. The previous Next.js source remains in `apps/web/`
as a legacy reference and is excluded from the active npm workspaces. See
[frontend/ARCHITECTURE.md](frontend/ARCHITECTURE.md) for the implemented routes, layers,
security/state decisions. Backend additions and remaining contract boundaries are documented
in [apps/api/ARCHITECTURE.md](apps/api/ARCHITECTURE.md).

## Current workspace

Source: `C:\xampp\htdocs\scoietyos1` (note the folder spelling).
The configured application database is **`societyos_web_dev`**. The existing `societyos`
database uses a different schema; `societyos1` contains phpMyAdmin configuration tables.
Do not reset/drop either existing database to install this application.

The original `phpmyadmin.sql` was an export of phpMyAdmin's own `pma__*` settings,
not SocietyOS. Its backup is `database/phpmyadmin-settings-original.sql`.
The updated root `phpmyadmin.sql` contains the actual application schema and Prisma
migration history. It excludes application accounts, password hashes and sessions.

## Start on this computer

For the usual restart after closing VS Code or restarting Windows, double-click
**`START-SOCIETYOS.cmd`**, or run `npm.cmd run local` in this folder. The shortcut checks
the private database connection, starts the existing XAMPP MySQL configuration if stopped,
and starts whichever app workspace is missing. It reuses healthy running app processes.
Keep the app terminal open. MySQL runs separately and can be stopped through XAMPP when
you finish. This shortcut does not import SQL, reset data, seed accounts or change passwords.
Use `npm.cmd run local:check` for a read-only database readiness check.

The manual alternative is:

1. Open `C:\xampp\xampp-control.exe` and start **MySQL**. The inspected port is **3306**.
2. Open PowerShell in this repository. Dependencies and ignored environment files are already configured.
3. Run:

```powershell
npm.cmd run dev
```

Open **http://localhost:3000**. The API runs at **http://localhost:4000/api**.
Apache and phpMyAdmin are not required to serve the website. Opening the folder through
`http://localhost/scoietyos1` does not start the React development or production server.
Local HTTP development supports both `localhost:3000` and `127.0.0.1:3000`. The frontend
uses the same loopback hostname for API requests, uploads and profile images so session
cookies work. Stay on one hostname during a session; each hostname has its own cookies.
Only the configured frontend port and its exact loopback alias are allowed in development;
production remains restricted to the configured `WEB_ORIGIN`.

To run the compiled application after `npm.cmd run build`, use `npm.cmd start`.
Keep XAMPP MySQL running. This serves the UI on port 3000 and the API on port 4000.

## Database SQL import and login

An SQL file is imported through phpMyAdmin; it does not run the website or ask for an
application email/password. Application login happens at `http://localhost:3000/login`.
The MySQL account in `DATABASE_URL` is separate from the application accounts below.

For a fresh import, create/select an **empty dedicated database** in phpMyAdmin, import
`phpmyadmin.sql`, and configure `apps/api/.env` to connect to that database with an
authorized MySQL account. Then run `npm.cmd run db:migrate` (the included history prevents
duplicate table creation), `npm.cmd run db:seed`, and `npm.cmd start` after building.
Do not import into `phpmyadmin`, the old `societyos`, or a database containing other tables.
The SQL intentionally contains no `CREATE DATABASE`, `USE`, or `DROP TABLE` statements.

Alternatively, with the private API environment configured for a local database,
`npm.cmd run db:setup` creates any missing database or its missing local MySQL account
without resetting existing account passwords. It can restore a missing account even when
the application database already exists; existing tables and records are preserved. Fresh
databases also need `db:migrate` and `db:seed`. Root access is required for setup; set `MYSQL_PWD` privately if root needs
a password, and unset it afterward. `MYSQL_BIN` can override the XAMPP mysql.exe path.

Use `npm.cmd run db:check` to verify connectivity and that the four main demo accounts
match your private `DEMO_PASSWORD`, without displaying any passwords. Changing
`DEMO_PASSWORD` alone does not reset existing accounts; the seed preserves their passwords.
Use the existing administrator recovery flow for a real password reset.
Use `npm.cmd run db:export` to regenerate the schema-only SQL from the configured database;
`MYSQLDUMP_BIN` can override the XAMPP mysqldump.exe path.
`npm.cmd run db:verify-import` checks the SQL in a new temporary database, compares it
with Prisma, and removes only that temporary database afterward. It requires local root access.

Before changing an existing local development database, run `npm.cmd run db:backup`.
It stores a private full SQL backup and row-count snapshot outside Apache's web root,
under `%LOCALAPPDATA%\SocietyOS\backups\<database>` on Windows. After migration,
`npm.cmd run db:verify-preserved` checks that the previous tables and row counts remain.
The current schema-only `phpmyadmin.sql` contains 28 application tables and four completed
migrations, without application accounts, sessions or private files.

On 22 October 2026, the local XAMPP system permission tables required recovery before
the dedicated application account could receive access. Backups are in the ignored
`.local-db-recovery` folder. The corrupted `mysql.db` table reported three grant rows
before repair and zero afterward; those unreadable old grants could not be recovered.
The `societyos_web_dev` account's grant was recreated. Permissions for unrelated local
application accounts may need to be reapplied. The application and MySQL system-table
checks pass, but the server startup log still reports pre-existing InnoDB LSN mismatch
warnings. A full XAMPP data-directory recovery is outside this project repair; do not
delete InnoDB data/log files as a shortcut. This is not a clean production database host.

## Fresh setup

Install Node.js 22+ and XAMPP, then start XAMPP MySQL. Confirm the port in
`C:\xampp\mysql\bin\my.ini`; change the example connection URL if necessary.

```powershell
npm.cmd install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item frontend/.env.example frontend/.env
```

Create an **empty, dedicated** database and database account using phpMyAdmin's SQL tab
or `C:\xampp\mysql\bin\mysql.exe -h 127.0.0.1 -u root -p`:

```sql
CREATE DATABASE societyos_web_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'societyos_web_dev'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_A_RANDOM_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES
ON societyos_web_dev.* TO 'societyos_web_dev'@'127.0.0.1';
```

Put the real credentials only in `apps/api/.env`:

```dotenv
DATABASE_URL="mysql://societyos_web_dev:URL_ENCODED_PASSWORD@127.0.0.1:3306/societyos_web_dev"
PORT=4000
WEB_ORIGIN=http://localhost:3000
NODE_ENV=development
DEMO_PASSWORD="CHOOSE_A_PRIVATE_RANDOM_DEVELOPMENT_PASSWORD"
```

The database name is configurable; `societyos` may be used on a genuinely empty installation.
URL-encode reserved characters in the password. Do not put a database URL in the frontend.
The local SQL account has migration privileges only on its database. Production should use
separate migration and runtime accounts, with no DDL privileges on the runtime account.

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

In Bash/general terminals use `npm` instead of `npm.cmd`. In PowerShell `npm.cmd` avoids
the default script execution-policy error for `npm.ps1`; changing system execution policy is unnecessary.
`scripts/setup-local.mjs` is a convenience for an untouched XAMPP installation; do not use it
against a shared or pre-existing database. `scripts/setup-isolated.mjs` records the one-time
isolated setup performed here; do not rerun it after configuration.

## Development accounts

All example data and account names are fictional DEVELOPMENT DATA. Passwords are the
private `DEMO_PASSWORD` value in `apps/api/.env`; no password is committed or printed by seed.

| Role | Email |
|---|---|
| Platform Super Admin | `super@demo.societyos.test` |
| Sunrise Society Admin | `admin1@demo.societyos.test` |
| Green Valley Society Admin | `admin2@demo.societyos.test` |
| Sunrise Resident | `resident11@demo.societyos.test` |
| Green Valley Resident | `resident21@demo.societyos.test` |
| Sunrise verified provider | `provider11@demo.societyos.test` |
| Sunrise pending provider | `provider12@demo.societyos.test` |
| Additional verified provider | `provider13@demo.societyos.test` |

Residents `resident12`, `resident13`, `resident22`, `resident23`, and corresponding provider
accounts exist using the same `@demo.societyos.test` suffix. Seed uses two societies, units,
six service categories, varied verification states, quotations, scheduled/in-progress/completed
jobs, status history, cash records, a review, complaints, active campaigns and notifications.
Seed is repeatable without overwriting existing passwords or resetting workflows. Integration
checks add explicitly labelled test activity; run them only against development databases.

## Website routes and permissions

Public routes: `/`, `/login`,
`/register/resident`, `/register/provider`, `/forgot-password`, `/reset-password`, `/privacy`, `/terms`.
The landing header scrolls to `/#how`, `/#services`, `/#about` and `/#help` on the same page.
Former `/how-it-works`, `/services`, `/about` and `/help` URLs redirect to those sections.
The old `/register` and `/register?role=PROVIDER` addresses redirect to the new registration routes.
The home header Log in button opens `/login`, which shows three role cards and a separate
Super Admin header button. Each role has its own sign-in page:
`/login/super-admin`, `/login/society-admin`, `/login/resident`, `/login/provider`.
The server checks the selected workspace against the authenticated account's stored role;
choosing a workspace never grants permissions. Valid credentials from a different role are
rejected without issuing a session. Admin signup is intentionally not public.
Registration supports residents and providers only. No public administrator signup exists.
Provider signup requires business details and a private CNIC image; society and service
categories are selected after signup. The success message and incomplete-setup reminder
link providers to Profile (service categories) and Coverage & verification (society review).
New residents select a society at signup; their house/unit is chosen later in Profile,
after the assigned Society Admin approves membership under `/society-admin/memberships`.
House assignment is optional during admin approval. Existing approvals and houses are preserved.

| Dashboard | Available modules |
|---|---|
| `/resident` | own requests/quotes/bookings/cash/reviews, verified directory, campaigns, complaints, notifications, profile |
| `/provider` | eligible requests, own quotations/jobs, category/availability/coverage settings, feedback, campaign offers, notifications, business profile |
| `/society-admin` | assigned society settings/blocks/houses/membership review, verification documents, provider reviews, service oversight, campaigns, complaints, reports |
| `/super-admin` | societies/admin assignment, accounts, provider governance, escalated complaints, categories, reports, audit |

Modules use a suffix, e.g. `/resident/requests`. Deep links include `/resident/requests/:id/quotes`,
`/resident/bookings/:id`, `/provider/jobs/:id`, and `/society-admin/campaigns/:id`.
Old `/dashboard/...` routes redirect to these role prefixes. Every API independently enforces
permissions, including the selected `societyId` filter. `/notifications` follows the current account.

| Action | Resident | Provider | Society Admin | Super Admin |
|---|---|---|---|---|
| Request/quotation reads | own | invited and currently eligible; own quotes only | assigned societies | audited oversight |
| Create request/select quote | own only | no | no | no |
| Submit/change/withdraw quote | no | own eligible work | no | no |
| Advance booking | no | assigned jobs | no | no |
| Cash report/confirm | report own completed job | confirm assigned reported cash | read assigned society | audited read |
| Review | own completed job; one review | no | no | no |
| Read customer feedback | own reviews and verified provider feedback in approved societies | own feedback | verified providers' feedback from assigned societies | audited provider oversight |
| Provider verification | no | view own | assigned societies | audited governance |
| Campaign | opt in/out | eligible offers | create/close in assigned societies | oversight |
| Complaint | own submissions/replies | no | assigned societies | escalated only |
| Users/societies/categories/audit | no | no | local resident reads; local unit creation | governance |
| Notifications | recipient only | recipient only | recipient only | recipient only |

## REST reference

The frontend defaults to `http://localhost:4000/api/v1`. Versioned responses use `{data,meta}`
or `{error:{code,message,fields},meta}`, with a server-generated request ID. Lists include
pagination metadata. The client normalizes these centrally. Legacy `http://localhost:4000/api`
still serves the response shapes listed below for compatibility. JSON mutations require an
`Origin` matching `WEB_ORIGIN` and, except login/register/reset, an authenticated HTTP-only
cookie. List endpoints use `page` (20 rows); request/provider/campaign/user lists also use `q`.
General responses use `{items,total,page}`, `{item}`, `{ok:true}`, or `{error}`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health`, `/public/options` | connectivity; active societies/units/categories |
| POST | `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/reset-password` | account/session flows |
| GET | `/auth/me`, `/dashboard` | current account and scoped database totals |
| GET/POST | `/requests` | scoped listing / resident creation |
| GET | `/requests/:id` | request and permitted quotation comparison |
| POST | `/requests/:id/cancel` | resident cancels an unbooked open request |
| POST | `/requests/:id/quotes` | eligible provider offer |
| PATCH | `/quotes/:id` | own amount/scope update or withdrawal |
| POST | `/quotes/:id/select` | resident's atomic quotation selection |
| GET | `/bookings` | scoped jobs, terms, cash, review and timeline |
| GET | `/bookings/:id`, `/campaigns/:id` | scoped durable detail pages |
| GET | `/quotes`, `/reviews` | own provider quotations / own resident reviews, provider feedback, or assigned-society verified-provider reviews |
| GET | `/providers/:id/reviews` | scoped rating average/count and paginated completed-job feedback |
| PATCH | `/bookings/:id/status`, `/bookings/:id/cash` | enforced job/cash transitions |
| POST | `/bookings/:id/review` | one eligible completed-job review |
| GET | `/providers` | directory or scoped verification overview |
| PATCH | `/providers/eligibility/:id` | administrator verification decision and reason |
| GET/POST | `/campaigns` | scoped campaign list / Society Admin creation |
| POST | `/campaigns/:id/participation`, `/campaigns/:id/offers` | resident participation / provider offer |
| PATCH | `/campaigns/:id/status` | Society Admin closure/cancellation |
| GET/POST | `/complaints` | permitted list / resident submission |
| POST | `/complaints/:id/responses` | append history and permitted status |
| GET | `/notifications` | recipient-scoped updates |
| PATCH | `/notifications/:id/read` | recipient marks read |
| GET/POST | `/societies` | permitted list / Super Admin creation |
| PATCH | `/societies/:id` | assigned Society Admin or Super Admin profile editing; activation/suspension is platform-only |
| PATCH | `/memberships/:id` | assigned Society Admin manages resident unit and society membership status |
| GET/POST | `/societies/:id/blocks`, `/societies/:id/houses` | assigned society block/house management |
| PATCH | `/societies/:id/blocks/:blockId`, `/societies/:id/houses/:houseId` | rename block / assign or edit existing house while retaining its ID |
| GET | `/societies/:id/memberships` | assigned Society Admin membership queue |
| PATCH | `/memberships/:id/status` | review status and reason; optional same-society house |
| PATCH | `/profile/house` | approved resident selects an admin-created house/unit in their own society |
| GET/POST | `/requests/:id/media` | authorized attachment list / owner upload on open request |
| POST | `/providers/me/societies/:id/documents` | provider's own verification upload |
| GET | `/providers/:id/societies/:societyId/documents` | owner or authorized administrator document list |
| GET | `/media/:id/content` | authenticated private download |
| GET | `/media/:id/preview` | authorized request image/video preview with range support |
| POST | `/societies/:id/admins`, `/societies/:id/units` | admin assignment / Society Admin unit creation |
| GET | `/users` | platform accounts or assigned society residents |
| PATCH | `/users/:id` | platform account activation/suspension |
| POST | `/users/:id/recovery-token` | audited, administrator-issued one-time recovery token |
| GET | `/admin/categories` | platform full category list, including inactive entries |
| GET | `/categories` | v1 public active categories; legacy platform category list |
| POST | `/categories` | platform category creation |
| PATCH | `/categories/:id` | platform category activation |
| GET | `/reports`, `/audit` | scoped status summaries / platform audit history |
| PATCH | `/profile` | own name/business/availability |
| GET | `/profile/images` | own profile/CNIC image metadata, without binary content |
| POST | `/profile/images/PROFILE`, `/profile/images/CNIC` | replace own database-stored JPEG/PNG (5 MB maximum); CNIC only for Society Admin and Provider |
| GET | `/profile/images/:kind/content` | authenticated owner-only image bytes, no-store |
| POST | `/profile/coverage` | provider requests pending eligibility in another active society |
| POST | `/ai/classify` | explicit manual fallback; no configured AI integration |

## State and security design

The avatar/name in the top-right links to the current role's Profile page. All four roles
can upload a profile photo, which refreshes the header immediately. Only Society Admin
and Provider can upload/view a private CNIC image. Resident and Super Admin cannot.
Each type replaces its prior image. These image bytes are stored in MySQL `UserImage`
MEDIUMBLOB columns with owner, MIME, size and SHA-256 metadata; they are not public files.
CNIC images are owner-only and uploading one does not grant a verified status. Image
metadata is selected separately so account/list responses never contain binary data.

New Provider registration requires a CNIC JPEG/PNG up to 5 MB. Submit multipart form data
with a `details` field containing the registration JSON and a `cnic` file. Both the legacy
registration endpoint and versioned provider alias enforce this requirement. Account,
provider profile, private image and audit are created atomically; invalid/missing files
leave no partial account. Resident registration remains JSON and requires no CNIC.
Existing providers are not subjected to a new service-action restriction. Historical
resident CNIC data is retained privately, omitted from account metadata and blocked by
the content/upload APIs; this policy update does not delete existing records.

For these database-backed uploads, MySQL `max_allowed_packet` should be at least `16M`.
This XAMPP installation was updated from `1M` to `16M` in its `[mysqld]` settings, with
the previous configuration backed up privately. Full backup exports use `--hex-blob`
so image data is preserved through SQL dumps. Include these private backups in your
database backup/retention policy.

Opaque random session tokens are stored hashed in MySQL, expire after eight hours, and are
sent in HTTP-only, SameSite=Lax cookies (Secure in production). Logout deletes the server
session. Login, registration and recovery use rate limits. Cookie mutations enforce Origin
to prevent CSRF. Passwords use bcrypt with cost 12; secrets stay out of browser bundles.
Recovery tokens are hashed, single-use, expire after 15 minutes and revoke existing sessions.
Super Admins issue them after external identity checking; no messaging delivery is claimed.

Quote acceptance locks the request through a conditional transactional update, changes quote
statuses and inserts one booking. Unique request/quote booking constraints provide a second
concurrency safeguard. Money uses integer minor units; PKR display divides by 100. Timestamps
are stored as UTC and displayed in browser-local time. No card, wallet or gateway fields exist.

Provider job transitions: awaiting confirmation → accepted → scheduled or in progress →
completed; cancellation is available before work, dispute during/after work. History records
the actor and timestamp. Residents may cancel their own bookings before work begins.
Cash: unrecorded → resident reported → assigned provider confirmed.
Verification is per society, with reviewer/time/reason records. An approval is not a safety
guarantee. Matching uses actual category, coverage, active account, availability and approval;
it does not invent distance or reliability scores.

The Prisma schema covers accounts/sessions/recovery, society/block/unit/membership, private media, provider profile,
categories/coverage/verification history, requests/invitations/quotes, booking/history/cash/review,
campaign/participation/offer, complaint/history, notification and audit tables. Migrations use
MySQL SQL, utf8mb4, indexed ownership/society filters, foreign keys and uniqueness constraints.

## Validation

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
# Starts and stops its own API on port 4001; uses the existing development database:
npm.cmd run test:all-integration
# With API running in another terminal:
npm.cmd run test:integration
npm.cmd run test:admin
```

The administrator suite creates a clearly labelled fictional society, assigns its administrator,
creates a resident and checks profile/unit/membership controls, role-specific login, forbidden
administrator self-registration, account suspension, and society isolation. It leaves those
fictional development records available for inspection. Both test suites need a running API.

The HTTP integration suite checks authentication failures, logout, RBAC, society isolation,
IDOR, persistence, manual AI fallback, eligibility, concurrent booking creation, status history,
cash authority, duplicate reviews, voluntary campaigns, complaints and notification ownership.
See `VERIFICATION.md` for actual execution results and verification limits.

## Production setup and first administrator

Use a secured production MySQL/MariaDB service, not an internet-exposed XAMPP installation.
Configure HTTPS/reverse proxy, explicit frontend origin, private environment variables and
backups. Configure production hosts/bind addresses as appropriate; the development API binds
only to loopback. Use `prisma migrate deploy` through the privileged deployment account;
switch runtime `DATABASE_URL` to a least-privilege account afterward. Never run development
seed on production. The seed deliberately refuses `NODE_ENV=production`.

For a clean production database, set private `BOOTSTRAP_EMAIL`, `BOOTSTRAP_NAME`, and
`BOOTSTRAP_PASSWORD` (16+ characters) in the API environment, then run:

```powershell
npm.cmd run admin:bootstrap -w apps/api
```

It refuses to replace an existing Super Admin. Remove bootstrap password variables immediately
afterward. Do not reuse any development accounts in production.

## Decisions and remaining work

- Website only; native mobile clients are outside this build.
- No external AI, OTP, email, SMS, WhatsApp or push adapter is configured. AI fallback is real
  and explicit; no API credentials are required for manual request creation.
- Request attachments accept JPEG/PNG/PDF up to 5 MB, plus MP4/WebM video up to 25 MB.
  Provider verification evidence remains JPEG/PNG/PDF up to 5 MB. Limits are five files
  per request and ten documents per provider/society.
  Defaults store bytes under `%LOCALAPPDATA%\SocietyOS\private-media\<database>`, outside
  Apache's web root. `MEDIA_STORAGE_DIR` may select another private absolute directory.
  The resident owner can read their own request files. Before booking, providers must be
  currently verified for that society, active, available, category-matched and invited to
  the request. After booking, only the selected currently verified provider retains access.
  Society Admin and Super Admin cannot list/download/preview resident request attachments.
  Preview controls show photos/videos before quoting; PDF remains download-only.
  Production retention/deletion, malware scanning and evidence policy remain to be agreed.
- Campaign offers are informational. They do not automatically create bindings, bookings or
  promised discounts. Campaign-to-individual-booking acceptance remains a future workflow.
- Current workflow defaults are development policy, not stakeholder sign-off: administrator-reviewed resident
  membership; society/platform provider approval; provider booking confirmation; resident cash
  report followed by provider receipt confirmation. Cancellation windows, rescheduling, dispute
  resolution, SLAs, retention/deletion and configurable policy administration need further work.
- Resident completed bookings display a visible 1–5 star review form, independent of cash
  confirmation. Only the booking owner can review it once; review creation is locked,
  audited and notifies the provider. Provider cards/profile show actual averages/counts
  and feedback. Society Admin's Provider reviews page includes only assigned-society
  feedback for providers currently verified there. Unrated providers show no invented score.
- Reports are live database status summaries. Advanced date filtering, configurable sorting,
  exports and a comprehensive settings console are not implemented.
- Forms use native constraints plus backend Zod validation. The dashboard view projections are
  generic records; sharing fully typed response schemas across the client/server is a remaining
  maintainability improvement.
- Terms/privacy are explicitly development placeholders. No production readiness is claimed.

## Troubleshooting

- Database unreachable: start MySQL, check port and `DATABASE_URL`; `/api/health` returns 503
  when the database is unavailable. Prisma connects directly to MySQL, not phpMyAdmin.
- Login says "Service unavailable" after reopening VS Code: the UI/API may be running while
  MySQL is stopped. Run `START-SOCIETYOS.cmd`, then retry login. A wrong application password
  returns an authentication error; the 503 service error requires checking the running services.
- Existing tables/migration conflict: do not use reset or drop. Use a clean database or plan an
  explicit reviewed data migration. The older `societyos` schema is incompatible with this one.
- Wrong credentials: verify the private API `.env`, password URL encoding, database name and
  grants. Do not paste secrets in issues or logs.
- Database exists but its local MySQL account is missing: run `npm.cmd run db:setup`, then
  `npm.cmd run db:check`. This recreates only the missing account from the private environment
  and grants it access to the configured database. It does not reset existing passwords or
  data. If the account exists with a different password, resolve that mismatch separately.
- API unreachable: run both workspaces, verify `VITE_API_URL` in `frontend/.env`, and restart Vite
  after environment changes (rebuild the production frontend). Ensure ports 3000 and 4000 are available.
- 403 on mutation: use the configured frontend origin (or its exact localhost/127.0.0.1
  alias in local HTTP development); API clients must send Origin. Other ports/sites remain blocked.
- Prisma engine download fails: allow the documented engine download through local network
  controls; no PostgreSQL service or Docker setup is necessary.
- A sandbox may block the `tsx` runner's Windows profile lookup with `uv_os_get_passwd ENOMEM`.
  Run npm commands in an ordinary local terminal; do not treat that message as a test pass.
