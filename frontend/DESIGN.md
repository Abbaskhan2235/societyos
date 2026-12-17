# Forest and mint frontend redesign

The supplied landing, sign-in and role-dashboard references guide the visual treatment.
This change is limited to frontend presentation. Existing routes, module navigation,
permission checks, event handlers, field constraints, API calls and database schema remain.
Controls shown only in the references (global search, account dropdown, Remember me) were
not added. Existing controls absent from the references retain their functionality and
receive the same theme. All statistics and records still come from the live API.

## Palette and implementation

| Token | Color |
|---|---|
| Forest 950 | `#051F20` |
| Forest 900 | `#0B2B26` |
| Forest 800 | `#163832` |
| Forest 700 | `#235347` |
| Sage | `#8EB69B` |
| Mint | `#DAF1DE` |

`src/styles/theme.css` is imported last, after the existing structural styles. It defines
the palette and shared typography, surfaces, forms, navigation, badges and responsive
layouts. Semantic warnings/errors retain amber/red. Existing Lucide icons remain SVGs,
with mint tiles and shadows for the illustrated treatment. No external font service is used.

The shared theme covers public/information/legal/help pages, workspace choice, all four
role sign-ins, both registrations, recovery/reset, all role dashboards, resource lists,
request/quote/booking/campaign details, administration, blocks/houses/memberships, provider
settings, private uploads, reports, search/pagination, dialogs and empty/loading/error states.
Society Admin uses the same system even though the references did not include its own screen.

## Artwork

Generated with the built-in imagegen tool and copied into this workspace. These are
decorative assets; they convey no verification, authorization or service status.

- `public/theme/neighbourhood.png`: transparent final neighbourhood artwork used on the
  landing, login and dashboard surfaces.
- `public/theme/neighbourhood-forest.png`: original render, retained as the source artwork.
- `public/theme/provider-tools.png`: transparent provider illustration for its hero banner.

Prompt set used:

1. **Neighbourhood generation:** "Use case: stylized-concept. Asset type: decorative artwork for an existing SocietyOS website redesign. Create a high-end 3D miniature residential neighbourhood diorama, a floating rounded-square emerald base carrying 5 elegant ivory contemporary houses and two small apartment buildings, green pitched roofs, lush sculpted trees and hedges, tiny winding pale pathways, warm glowing windows. A couple of translucent mint glass rounded-square emblems float around it showing a simple shield check and people symbol. Fine glowing sage orbital lines subtly connect the neighbourhood. Style sophisticated polished architectural product render with realistic soft material, premium CGI depth and ambient shadows, not cartoon clipart. Palette exclusively forest green #051F20 #0B2B26 #163832 #235347, sage #8EB69B, pale mint #DAF1DE, ivory houses. Scene centered and complete, entire floating base visible, 12 percent safe margin around subject. Square image with uniform very dark forest #0B2B26 background, gentle soft sage glow near center, clean dark corners. Camera isometric front three-quarter elevated view. No typography, no text, no logos, no wordmarks, no border, no dashboard or UI. This will be reused as hero artwork in light landing page and dark login and dashboard banners. Render at high quality with crisp details."
2. **Transparent edit:** "Use case: background-extraction. Asset type: decorative 3D neighbourhood artwork cutout for SocietyOS website. Edit this existing asset: remove ONLY the dark forest backdrop and make the background truly transparent. Preserve the entire beautiful 3D miniature neighbourhood, its base, buildings, trees, the two glass shield/people emblems and their subtle orbit. Keep emerald/ivory colors, warm windows, same camera, same crisp geometry and composition. Clean soft edge antialiasing. Preserve the subject's soft contact shadow near the floating base if possible. No text or logos; no new objects. Output a high-quality transparent PNG cutout that can sit on pale mint and dark forest webpage backgrounds."
3. **Provider illustration:** "Use case: stylized-concept. Asset type: SocietyOS provider dashboard hero illustration. Create one premium polished 3D CGI miniature scene: an elegant dark emerald open tool case holding neatly arranged wrench, screwdriver and pencil, next to a small ivory modern house with forest-green roof, a few lush sculpted shrubs and trees on a floating rounded green base. A translucent sage green glass rounded-square shield-check emblem floats nearby, with a subtle pale sage orbital light curve. Palette #051F20 #0B2B26 #163832 #235347, sage #8EB69B, pale mint #DAF1DE, ivory house and brushed steel tools, warm windows. Same sophisticated architectural product-render aesthetic as an isometric contemporary residential diorama. Elevated front three-quarter camera, entire object visible with 12 percent margin, compact horizontal subject composition. Crisp finely detailed realistic materials, soft ambient light, no people, no text, no logos, no labels, no watermark, no UI, no buttons. Truly transparent background and clean soft antialiased object edges. Intended to sit in the right half of a dark forest website banner."

## Verification

All four authenticated roles use the shared `workspace-effects` layer in DashboardLayout.
`useWorkspaceMotion` observes asynchronous page surfaces with one frame-coalesced scan,
reveals top-level panels once, avoids nested reveal transforms, and instantly shows focused
forms. It does not remount controls or change application state. Route/society/query changes,
removed records, reduced-motion changes and unmount clean up observations and queued work.
`workspace-motion.css` adds stable card depth, decorative icon movement, button/nav feedback,
input focus rings and native file-picker styling across modules. Existing decorative model
motion remains shared. `scripts/workspace-motion.test.mjs` checks all four role shells,
async records, form identity/values/submit, keyboard focus, fallbacks and cleanup offline.

`PublicHeader.jsx` now uses a sticky glass frame with pill section links and visible-section
highlighting. How it works, active Services, About and Help live on the landing page;
the four former information URLs redirect to the matching anchor. `landing-sections.css`
keeps these links visible in a second header row on mobile and supplies anchor offsets.
Services retain live public categories with retry/empty states, About uses factual platform
principles, and Help combines the existing FAQs and account-support guidance. Existing
reveal/icon/model motion and reduced-motion handling continue to apply. Privacy and Terms
remain separate. No account or service workflows were changed.

Four role sign-ins and the support/reset pages use the scoped `AuthPage` shell and
`auth-polish.css`: rounded glass cards, role icon badges, inset credential fields with
focus-within rings, stable hover targets, finite entrance/reveal motion and clear busy,
error and success states. Recovery describes the existing administrator/token process
in three visual steps; form fields, role checks, token constraints and submit payloads
remain unchanged. Decorative illustration motion is reused. Resident/provider registration
also uses the same shell, with icon fields, clear role tabs and a styled private CNIC
file picker. Signup fields, multipart submission and deferred society/category/house
setup rules stay unchanged. `scripts/auth-forms.test.mjs` exercises the actual forms/router
with synthetic transport; it never changes live passwords or writes application data.

The `/login` workspace selector now places Super Admin access in its brand header and
shows three Society Admin, Resident and Provider cards. Its scoped `workspace-choice.css`
uses asymmetric rounded glass surfaces, mint depth, descriptive tags and circular arrows.
Cards use three desktop columns and one mobile column, retaining whole-card keyboard links.
It reuses the existing reveal hook and decorative artwork motion, with the same focus,
reduced-motion and missing-API fallbacks. The duplicate role-card section was removed from
the landing page; its header Log in button opens this workspace selector.

The public header now has one Log in button; the hero retains its existing registration
CTA. `landing-motion.css` adds a finite, staggered hero-copy entrance, one-time scroll
reveals, rounded service-icon depth/glow, and inner-icon/card/link hover feedback. Category
anchors stay stationary and their old rectangular inset hover is overridden only on the
landing page. Reveal effects progressively enhance visible content, reveal on keyboard
focus, and fall back to fully visible content without IntersectionObserver.

`MotionArtwork.jsx` shares bounded pointer tilt, parallax and glow with the community,
auth, workspace-choice and four role-dashboard illustrations. These remain decorative;
user profile photos, private evidence and CNIC images do not receive decorative motion.
Touch/coarse pointers and reduced motion stay static. The original `NeighbourhoodScene.jsx`
and `theme.css` are unchanged, preserving the existing main house illustration animation.
`node --test scripts/landing-motion.test.mjs scripts/hero-scene.test.mjs` checks navigation,
bounded/coalesced updates, pointer exit, preferences, keyboard reveal, fallbacks and cleanup.

The landing neighbourhood now uses `NeighbourhoodScene.jsx`: a stationary outer pointer
target with a gently tilting inner scene, layered glass cards and a soft cursor-positioned
glow. Pointer updates are coalesced with requestAnimationFrame; exit/cancel returns to rest.
Touch/coarse pointers and reduced-motion preferences keep the scene static. No new action
controls or workflows are introduced. Run `node --test scripts/hero-scene.test.mjs` for
the isolated pointer/preference/cleanup regression check.

Live React/jsdom checks cover existing public/auth controls, all role overviews and
representative modules, plus login, registration and request publishing/reloading. These
are functional checks, not screenshots or responsive visual QA. The browser connector
returned an empty inventory and `Browser is not available: chrome`; actual browser
rendering and keyboard/responsive interaction remain unverified. See `VERIFICATION.md`.
