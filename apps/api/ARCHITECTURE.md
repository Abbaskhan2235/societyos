# Backend foundations

This increment follows the supplied backend, database and API proposals while retaining the
working Express/TypeScript, Prisma/MySQL application. It does not replace the database with
JSON files. `DATA_MODE`, when set, must be `mysql`; unsupported modes fail explicitly.

## Structure

- `src/core/contracts.ts`: shared authenticated actor and database/security dependencies.
- `src/core/api-version.ts`: `/api/v1` compatibility, response envelopes and request IDs.
- `src/modules/community/{routes,service,repository}.ts`: validated block/house management
  and resident membership reviews, with transactional notifications and audit records.
- `src/modules/media/`: route-specific multipart parsing, signature validation, access
  policy, private file persistence and transactional quota/metadata storage.
- `src/server.ts`: application composition and the preserved existing workflow routes.
  Further extraction of those older features is incremental work.

## Additive database migration

`202610220001_community_media` adds `Block`, `MediaAsset`, membership review fields and
nullable block/house-number fields on `Unit`. A composite foreign key prevents linking a
unit to a block in another society. Existing unit IDs, labels and memberships remain intact.
Existing membership approval flags are backfilled into explicit statuses. New resident
registration starts `PENDING` without requiring a house; an assigned Society Admin records
a reason for approval/rejection/suspension. House assignment during review is optional.
After approval, `PATCH /profile/house` lets the resident select an existing house in their
own active society. The transaction rechecks approval and changes only their house ID,
with an audit record. The compatibility boolean is synchronized during admin reviews.

A full private backup was taken before migration. The preservation helper checks old table
and row counts; it does not establish byte-for-byte equivalence of every record. The exported
SQL is schema-only, now with four migration-history records, and was roundtrip-verified against
Prisma. Do not import it over an existing application database; use `db:migrate` there.

## Private media

Uploads authenticate and authorize before parsing and again before saving. Request files
accept JPEG/PNG/PDF up to 5 MB or MP4/WebM up to 25 MB; verification documents remain
JPEG/PNG/PDF up to 5 MB. MIME/signature checks, a generated
storage filename and SHA-256 metadata. Request and provider/society quotas are serialized
through database row locks. Open-request uploads check ownership and open state again
inside that transaction, preventing a concurrent booking from bypassing the rule.

The default byte store and full database backups are outside the Apache/project web root,
under the current account's local SocietyOS data directory. API metadata never exposes a
storage path/key. Downloads require a current session and current ownership/society access,
send no-store/nosniff/CSP headers and record an audit event. Request file access belongs to
the resident owner and, before booking, active/available/category-matched invited providers
currently verified in that society. After booking only the selected verified provider can
read them. Both administrator roles are denied request file lists, downloads and previews.
Image/video preview uses authorized same-site inline responses with HTTP range support.
Verification documents are
available to their provider and authorized administrators, never the resident directory.

Uploads are rate-limited. Failed metadata/quota saves remove the file written by that
attempt. A process crash between disk write and database commit may leave an orphan file;
production reconciliation, deletion/retention and malware scanning are future work. Synthetic
test files are not real identity documents.

## Versioned contract

`modules/reviews/service.ts` reuses the existing Review/Booking tables. Completed-job
owner reviews are transactional, lock the booking, preserve unique-per-booking enforcement,
and add provider notification/audit records. No cash confirmation is required to review.
Provider list averages/counts use one parameterized aggregate query per page; feedback
details are paginated. Resident-directory/Society Admin feedback is scoped to approved
active societies and the provider's current verification in each matching booking society.
Provider owners can read all their own feedback. Super Admin provider oversight is audited.
Review list DTOs omit resident identity. No schema migration is needed for this increment.

The follow-up `202610230001_profile_images` migration adds `UserImage`, an owner/type-unique
table with actual image bytes in a MEDIUMBLOB. Profile photos are available for all four
roles; CNIC is restricted to Society Admin and Provider, with Resident and Super Admin
explicitly denied on both upload and read. These records
are separate from disk-backed request/verification media. `modules/profile-images/routes.ts`
uses route-local authenticated multipart parsing, a 5 MB limit, JPEG/PNG signature/MIME
validation, atomic replacement and an audit entry. Auth/list responses select metadata
only, never bytes. Content endpoints accept no target owner and serve only the current
account's image with no-store/nosniff headers. Cross-Origin-Resource-Policy permits same-site
embedding for the separate frontend/API ports while session authorization remains required.

No identity review or verified status is inferred from a CNIC upload. MySQL packet size
must support the upload; this local XAMPP host now uses 16 MB. Binary-aware full SQL backups
use `--hex-blob`. The schema export now contains 28 application tables and four migrations.

Provider registration now requires multipart `details` JSON plus a `cnic` JPEG/PNG, up
to 5 MB. The shared image validator is used before writing any account. A nested Prisma
create atomically stores the user, provider profile, CNIC image and audit. Society and
category inputs are optional for provider signup; the current frontend omits them and
providers configure them later through profile categories and coverage review requests.
Legacy clients supplying valid selections remain supported. Resident society selection
remains required; house selection moves to the approved resident's Profile. Provider
eligibility checks remain unchanged. Versioned
registration aliases force the intended role after multipart parsing. Missing/invalid
CNIC fails for legacy and versioned provider signup, while resident JSON signup stays
available without CNIC. No new schema migration or existing-provider action gate is added.
Historical resident CNIC rows are preserved but hidden from auth/image metadata and
blocked on reads/writes under the new role policy.

`/api/v1` routes use the same authenticated services as legacy `/api`. Success responses
use `data` and `meta` (including `requestId` and shape/pagination metadata); errors use
`error.code`, `error.message`, `error.fields` and `meta.requestId`. Validation failures on v1
use 422. Legacy response shapes remain unchanged. The frontend normalizes both contracts.
Public v1 categories list only active records; `/admin/categories` exposes the protected
governance list. Versioning here does not imply every endpoint in the proposed document exists.

## Preserved decisions and remaining work

- Hashed, revocable HTTP-only cookie sessions and Origin checks remain in use. No JWT or
  browser-stored bearer-token migration was introduced.
- Existing request creation immediately publishes. The frontend's draft is tab-local;
  server-side draft/publish endpoints and idempotency keys remain future work.
- Cash reporting/confirmation and campaign participation retain the existing application
  rules. Campaign-offer acceptance into individual bookings is not implemented.
- There is no JSON repository adapter, external AI or messaging integration in this increment.
- Production file evidence/retention policy, malware scanning, operational deployment and
  the remaining proposed contract require further implementation and agreement.
