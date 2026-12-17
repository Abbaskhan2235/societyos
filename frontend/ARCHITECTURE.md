# SocietyOS frontend

Implemented from the supplied `01-FRONTEND.md`, with the user-confirmed React/Vite/JavaScript migration.

## Active applications

- `frontend/`: React 19, Vite, React Router, JavaScript/JSX, plain shared CSS.
- `apps/api/`: existing Express/TypeScript API and Prisma/MySQL connection.
- `apps/web/`: preserved previous Next.js implementation, excluded from npm workspaces.

The follow-up backend update adds blocks, house assignments, membership reviews and private
media through an additive migration. Existing unit IDs and records are preserved. The existing
`societyos_web_dev` connection remains in the private API environment. Browser code never
imports Prisma, SQL, backend modules, or mock JSON records.

## Structure

| Directory | Responsibility |
|---|---|
| `src/app/` | React Router routes, role guard, global error boundary |
| `src/layouts/` | Public, auth and shared dashboard shells |
| `src/components/ui/` | Reusable navigation link, status badge and empty state |
| `src/features/auth/` | Login, separate registrations, recovery, session API |
| `src/features/public/` | Home, information pages, live options API and fetch hook |
| `src/features/requests/` | New request form, recoverable draft, advisory API fallback |
| `src/features/providers/` | Category/availability settings and coverage requests |
| `src/features/community/` | Society blocks, houses and resident membership review |
| `src/features/media/` | Authorized private-file listing, download and upload progress |
| `src/features/reviews/` | Visible star review form, average/count display and scoped provider feedback |
| `src/features/workspace/` | Existing operational screens and cached API gateway |
| `src/context/` | Server-authenticated account and approved society selection |
| `src/constants/` | Roles, module navigation, route aliases, labels |
| `src/lib/` | Credentialed HTTP client, normalized errors, in-memory query cache, formatting |
| `src/styles/` | One shared plain-CSS styling system |

The forest/mint visual redesign is documented in [DESIGN.md](DESIGN.md). `theme.css`
loads last and styles existing routes, forms, resource/detail screens and shared states.
The redesign does not replace authentication, API contracts, workflows or database models.

The original operational workspace was retained to preserve working request, quote,
booking, cash, review, campaign and administration flows. Shared layout and new feature
forms are separate components; further splitting of the older resource-card renderer
can be done incrementally without changing the API contract.

## Routes

Authenticated pages share DashboardLayout's presentation-only `workspace-effects` layer.
Its motion hook observes async panels without remounting fields or mutating API/form state,
and cleans up on route, query and society changes. Keyboard focus reveals pending panels
instantly; reduced motion or missing browser APIs keeps content visible. All role modules
receive scoped card/icon/nav/button/focus feedback through `workspace-motion.css`.

Public: `/`, `/login`,
`/login/:role`, `/register/resident`, `/register/provider`, `/forgot-password`,
`/reset-password`, `/privacy`, `/terms`.
How it works, Services, About and Help are landing sections (`/#how`, `/#services`,
`/#about`, `/#help`). Former standalone paths redirect to those anchors. Privacy and
Terms retain separate pages. The shared sticky header supports desktop/mobile section
links, visible-section highlighting, reduced-motion-aware hash scrolling and history.

| Prefix | Modules |
|---|---|
| `/resident` | Overview, providers, requests/new/detail/quotation comparison, bookings/detail, campaigns/detail, reviews, complaints, notifications, profile |
| `/provider` | Overview, requests/detail, quotes, jobs/detail, categories, coverage/verification, availability, feedback, campaigns/detail, notifications, profile |
| `/society-admin` | Overview, society settings, blocks, houses/units, memberships, residents, provider verification, requests/detail, bookings/detail, campaigns/detail, complaints, reports, notifications, profile |
| `/super-admin` | Overview, societies, administrator assignments, users, provider oversight, categories, requests, bookings, campaigns, escalated complaints, reports, audit, notifications, profile |

`/notifications` follows the current account. `/403` and unmatched routes have explicit
screens. Old `/dashboard/:role/...` addresses redirect to the new prefixes. The old
`/register?role=PROVIDER` link also redirects correctly.

Detail examples: `/resident/requests/demo-request-0`,
`/resident/requests/demo-request-0/quotes`, `/resident/bookings/:id`,
`/provider/jobs/:id`, `/society-admin/campaigns/:id`. The production server falls back
to the SPA entry point so direct navigation/reload works.

## State, security and persistence

- Account state is fetched from `/auth/me`; route guards handle anonymous and wrong-role access.
- The top-right avatar/name links to each role's profile. Shared profile-photo/CNIC forms
  save through authenticated multipart APIs and refresh auth metadata immediately; a new
  image ID updates the avatar URL after replacement. CNIC controls are limited to Society
  Admin and Provider; Resident and Super Admin have profile-photo uploads only.
  These are MySQL-backed owner-only images, separate from request/verification documents.
- Provider registration requires a private CNIC image and submits validated multipart
  data without society/category choices. Success guidance and a workspace reminder point
  to the category form reused on Profile and the existing Coverage & verification page.
  Provider signup does not depend on public options being available. Resident registration remains JSON without CNIC. Existing provider service actions
  are unchanged. The HTTP layer supports both JSON and multipart without setting a file boundary.
- The existing opaque, hashed, revocable HTTP-only session cookie is retained. It expires
  after eight hours. Production uses Secure cookies; local HTTP uses the existing development
  setting. The document's JWT transport was a proposal; token-format migration is not needed
  for this frontend and has not been silently introduced. No bearer token is stored in browser storage.
- Writes require an allowed frontend Origin; production uses exact `WEB_ORIGIN`. Local
  HTTP development also accepts its localhost/127.0.0.1 alias at the same port. Local API
  URLs follow the browser hostname so session cookies and authenticated image uploads
  work from either address. Backend role/ownership/society checks remain authoritative.
- The selected approved society filters API reads and new forms. Super Admin can select all societies.
  The backend independently validates `societyId`; changing a URL cannot grant another society's access.
- Remote data is cached in memory for 15 seconds and invalidated on mutation, login, logout and
  society/account changes. Request versions prevent delayed responses from replacing current views.
- Search and pagination live in `?q=...&page=...`. Loading, empty, error/retry and success states are visible.
- New request text drafts use tab-scoped sessionStorage keyed by account and society. Publishing
  or signing out removes them. Login credentials and tokens are not saved there.
- Provider categories, availability and pending coverage requests save through the existing tables.
  Providers cannot approve themselves. New quote/review/detail endpoints enforce ownership.

## Backend integration and remaining boundaries

- `/society-admin/blocks`, `/houses` and `/memberships` use database-backed APIs. Existing
  units can be assigned a block and house number without replacing their IDs or memberships.
- New residents select a society at signup without a house/unit. An assigned Society Admin
  records a reason and approves membership without needing a house assignment. The approved
  resident chooses a house/unit created by that society's admin in Profile. Pending,
  rejected/suspended and inactive-society memberships cannot change their house. Existing
  approved memberships and assigned houses stay unchanged.
- After publishing an open request, its resident can add JPEG/PNG/PDF files (5 MB) or
  MP4/WebM video (25 MB). Eligible verified providers can preview the evidence before
  quoting; after selection only the selected verified provider retains access. Request
  attachments are hidden from both administrator roles in UI and API. Provider verification
  documents retain their separate owner/authorized-admin policy. Storage is outside Apache.
- Completed bookings visibly offer a 1–5 star form. Provider cards and their own profile
  show real average/count and paginated feedback. Society Admin's `/provider-reviews`
  module shows only reviews from assigned societies for currently verified providers.
- The client defaults to `/api/v1` and normalizes its structured envelopes in the HTTP layer.
  The legacy `/api` response shapes remain available for existing consumers.
- AI classification currently returns `available: false`. The advisory button displays the
  server message and manual category selection remains usable. No fabricated AI success is shown.
- No native mobile application, email/SMS delivery, new payment gateway, finalized legal
  policy or campaign-to-booking contract is claimed.
- The complete proposed API contract, JSON repository adapter, JWT transport, request
  draft/publish API and idempotency-key support are not implemented by this increment.

## Running and checking

Start XAMPP MySQL, then from the repository root:

```powershell
npm.cmd run dev
# Or, for the compiled application:
npm.cmd run build
npm.cmd start
```

Frontend: `http://localhost:3000`; API: `http://localhost:4000/api/v1`.
Set optional `VITE_API_URL` in `frontend/.env` before building; real database credentials
remain only in `apps/api/.env`. Use `localhost` consistently for browser origin/cookies.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:all-integration
```

The frontend `typecheck` script checks JavaScript/JSX syntax and imports; API TypeScript
is checked with tsc. Integration orchestration starts its own API on port 4001 per suite
and stops only those processes, leaving the user's app and its rate limits alone. It uses
the existing development database and leaves labelled fictional integration records.
React DOM tests use jsdom with actual API/database calls and a test HTTP cookie jar;
they are not visual, responsive-layout or real-browser CORS/cookie tests.

Implementation references: [Vite guide](https://vite.dev/guide/),
[React Router declarative installation](https://reactrouter.com/start/declarative/installation).
