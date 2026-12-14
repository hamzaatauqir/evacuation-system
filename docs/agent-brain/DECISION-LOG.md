# Decision Log — Embassy Portal

## 2026-12-14 — Ad videos start with sound when the browser allows it

- Owner asked for sound on by default instead of muted. Browsers (Chrome,
  Safari/iOS, Android) refuse unmuted autoplay until the visitor has
  interacted with the site, so this cannot be forced; it is best-effort:
  1. every video first tries `play()` **unmuted**;
  2. on `NotAllowedError` it plays muted and arms a one-shot document `click`
     listener that switches the sound on at the visitor's first click/tap
     anywhere — except the video's own controls, the ✕ close buttons and the
     dimmed backdrop (so closing never produces a burst of sound);
  3. "Tap for sound" stays visible while muted.
- The banner video normally gets sound at once: closing the popup is a click,
  so the browser then allows it. Chrome also remembers interaction per site, so
  returning visitors in the same session get sound immediately.
- Same logic in `HomepageAds.tsx` (React, cwakuwait.com) and `site-ads.js`
  (Flask homepage + admin preview). Admin hints updated.
- Verified 2026-12-14 in Chrome: fresh visitor → muted, a click on the
  description → sound on; returning visitor → sound from the start; ✕ on a
  muted popup → zero volume changes, then banner plays with sound.
  `ads_workflow.py` 149/149, other suites green, `vite build` OK.

## 2026-12-14 — Banner video (follow-up to popup video)

- The banner gets its **own** optional video slot (column `banner_video`,
  additive), mirroring how it has its own image. Video code is now slot-based:
  `core.VIDEO_COLUMNS = {'popup': 'popup_video', 'banner': 'banner_video'}`;
  `upload-video` / `remove-video` take `slot` (missing = `popup`, so the
  original contract still works; unknown slots are rejected).
- **Never two videos at once:** the banner video does not start while the
  popup is open; it starts (muted, "Tap for sound") after the popup closes and
  once at least half of it is on screen (IntersectionObserver). A banner that
  is never scrolled to only loads metadata. Banner image = cover + fallback.
- Verified 2026-12-14: `ads_workflow.py` 149/149 (20 new banner checks), all
  other suites green, `vite build` OK; Chrome on Flask homepage + React site:
  banner held at 0:00 while popup played, started after close, unmute works
  with a real click.

## 2026-12-14 — Popup video for homepage advertisements

- **What:** optional video on the large homepage popup (not the banner), uploaded
  from `/admin/advertisements`. Plays as soon as the popup opens, above the
  existing heading / description / call-to-action link. New column
  `popup_video` (additive `ALTER TABLE` in `ads/schema.py`, idempotent).
- **Autoplay is always muted** — every major browser blocks autoplay with
  sound. A "Tap for sound" button unmutes; native controls are shown.
  `prefers-reduced-motion` visitors get the cover image + play button instead.
- **Popup image = cover picture + fallback:** used as `poster`, and swapped back
  in if the video fails to load/play (React `onError` and site-ads.js).
- **Formats:** MP4 or WebM only, max 40 MB (below the 50 MB request cap — the
  body is held in memory). Extension and container signature must agree;
  `.mov`/QuickTime-brand files are refused with "export as MP4". HEVC/H.265 MP4
  (iPhone default) is accepted with a warning. No server-side transcoding (no
  ffmpeg on the host).
- **Byte-exact upload reader** `media.extract_video_upload` (offset-based, no
  per-part copies); the shared `extract_multipart_upload` strips trailing CR/LF.
- **Range support:** `/ads/media/*` now answers single byte-range requests
  (206/416, `Accept-Ranges`) and streams in 256 KB chunks — Safari/iOS will not
  play video otherwise. Applies to images too (harmless).
- Upload and remove both bump `content_version` (audited `video_uploaded` /
  `video_removed`); remove detaches only, files never deleted (v1 policy);
  duplicate carries the video.
- Bandwidth note: every popup view downloads the video from the Render backend;
  keep clips short (30–60 s at 720p is usually under 20 MB).
- Verified 2026-12-14: `ads_video_unit.py` 43/43, `ads_workflow.py` 129/129
  (Pillow venv, no SKIP), `ads_module.py` 39/39, `ads_public_api.py` 43/43,
  `routes.py` 70, `site_ads_logic.mjs` 26/26, React `npm run smoke` all green,
  `vite build` OK. Browser-verified in Chrome on both the Flask homepage and
  the React site (cross-origin): muted autoplay, unmute, close, image fallback.

## 2026-12-13 — Legal & OPF now links to the external legal service

- **Owner decision:** every public "Legal & OPF" entry point on cwakuwait.com
  goes to `https://service.cwakuwait.com/legal/language.html`, the new dedicated
  legal service where anyone can log complaints/issues. Single constant
  `LEGAL_SERVICE_URL` in `community-welfare-ui/src/lib/publicRoutes.ts`.
- Changed: homepage service card (`CwaHomePage.tsx`, same-tab
  `window.location.assign`, like KSA Transit), header nav desktop + mobile
  drawer (`PublicHeader.tsx`, `external: true`), footer (`PageFooter.tsx`,
  `<a>` for absolute URLs).
- **`/legal-opf` SPA route now redirects** (owner request) via
  `components/LegalServiceRedirect.tsx` (`location.replace` + fallback button),
  so old bookmarks land on the new service. `LegalOpfPage.tsx` is kept in the
  tree but unrouted — easy to restore.
- NOT changed: the Flask backend's own `/legal-opf` page and its homepage card
  in `server.py` (evacuation-system.onrender.com) — that is not cwakuwait.com.
- Commit `8da2a2f`, pushed to `community-welfare-ui-update` +
  `embassy-portal-new-update`; live bundle `index-TvW0K5A5.js` verified
  2026-12-13 to contain the URL and redirect.

## 2026-08-10 — Embassy Forms Library (staff-managed public downloads)

- **Domain module, not monolith:** all logic in `app/domains/forms/`
  (core/schema/storage/audit/service/routes), mirroring `ads`. `server.py` got
  ~90 additive lines (guarded import, `FEATURE_FORMS_LIBRARY` flag, `configure()`,
  `ensure_schema()` in `init_db()`, GET/POST dispatch tails, `FORMS_URL` +
  homepage fragments in `public_route_context`, `render_main_app_html`).
- **PDF only (owner decision).** DOC/DOCX deliberately unsupported: DOCX is a
  ZIP container so content validation is far weaker, many citizens cannot open
  it on a phone, and the Embassy wants a fixed non-editable document.
- **Nothing is ever hard-deleted (owner decision).** `ARCHIVED` is terminal but
  reversible; there is no delete route and no delete function. Superseded files
  stay on disk and gain an `embassy_form_versions` row, so a mistaken
  "Replace File" is recoverable. A genuine erasure is a deliberate `sqlite3`
  action in the Render shell, not a button.
- **Two public surfaces, deliberately different prefixes:**
  `/api/public/forms` is JSON under `/api/` so `_cors_headers_if_api()` applies
  the CORS allowlist automatically; `/forms/download/<id>` is NOT under `/api/`
  because file responses carry no CORS headers and must be reached by top-level
  navigation (a plain `<a href>`), never `fetch()`. Same reasoning as
  `/ads/media/*`. Both React and the backend template use anchors.
- **Public download URL is stable across replacement** — `/forms/download/<id>`
  never changes, so printed/bookmarked links survive a new revision. That is why
  the download cache is `max-age=300`, NOT the `immutable` used for ad media
  (whose URL carries a unique generated name).
- **Downloads are always `Content-Disposition: attachment`**, so a crafted PDF
  never renders inside the Embassy's own origin. PDFs are NOT scanned for
  `/JavaScript` or `/OpenAction`: real government forms are frequently fillable
  AcroForms whose field validation is JavaScript, so that check would reject
  legitimate documents. Transport-level mitigation instead.
- **Own byte-exact multipart reader** (`storage.extract_upload`). The shared
  `server.py:extract_multipart_upload` ends with `rest.rstrip(b'\r\n')`, which
  strips *every* trailing CR/LF rather than the single delimiter CRLF — any file
  ending in a newline (most PDFs, `%%EOF\n`) is silently truncated. Harmless for
  the OCR paths that use it; unacceptable when the file is re-served and a
  digital signature would break. **The shared helper was deliberately left
  alone** — it is load-bearing for Iraq/MOFA, hostel and ads uploads.
- **Roles enforced in-handler, not by route RBAC.** `FULL_SYSTEM_ROLES` contains
  admin, operator AND operator_special, so `can_access_admin_route()` admits all
  three. `MANAGE_ROLES = {admin, operator}` (upload/edit/replace/publish/reorder);
  `ADMIN_ROLES = {admin}` (archive/restore, categories, audit trail).
  `operator_special` is excluded — the dashboard already hides every
  `[data-cwa-nav]` button from it.
- **Categories are data, not an enum** (`embassy_form_categories`, seeded with 7
  rows). The brief requires staff to run the library without a developer; a
  hard-coded list fails on the first new consular category. Re-seeding only ever
  inserts a missing slug, so an admin rename is never reverted on restart.
- **XSS:** the public page injects one JSON payload and builds its DOM with
  `textContent` only; React renders staff text as text nodes. Staff-entered
  content is never placed in an HTML token — `render_template_with_context()`
  escapes nothing.
- **Audit:** dedicated append-only `embassy_form_audit` (matching every recent
  module), plus ONE summary row in the global `audit_log` for publish and
  archive only. Public downloads are counted (`download_count`) but never
  individually logged — that would be a high-volume table of IP-adjacent data
  with no operational value.
- **Storage:** `/data/embassy_forms/` via the standard
  `RENDER_DISK if exists else PROJECT_ROOT` fallback. NOT `/var/data` — that path
  does not exist in this deployment (it survives only as a generic example in
  `TOTP_2FA_Implementation_Plan.md`).
- **Kill-switch:** `FEATURE_FORMS_LIBRARY=0` → all routes 404, nav hidden, and the
  homepage card/nav links vanish. The card is injected from `server.py` via
  `__FORMS_CARD__` / `__FORMS_NAV_LINK__` / `__FORMS_MOBILE_LINK__` rather than
  hard-coded in `cwa_home.html`, precisely so the flag removes it cleanly instead
  of leaving a link to a 404.
- **Fixed while here:** `/dashboard` rendered `MAIN_APP` without substituting
  `__ADS_NAV_BUTTON__`, so that literal string was visible in the sidebar. Both
  render sites now go through `render_main_app_html()`.
- Verified 2026-08-10: `py_compile` clean; `routes.py` 70/70 (16 new CHECKS);
  `forms_module.py` 107/107; `forms_workflow.py` 89/89 (localhost E2E);
  `ads_module` 37, `ads_public_api` 43, `ads_workflow` 77, `hostel_module` 21 —
  all identical to a stashed pre-change baseline; frontend `typecheck` 11 errors
  (all pre-existing in `AdminNursesAccommodationPage.tsx`, unchanged), `build`
  green, `lint` clean, `npm run smoke` 5/5 suites green. Flag-off boot verified
  forms-free; upload → restart → download verified byte-identical.
- Route inventory NOT appended (matches hostel/ads precedent — the baseline is a
  no-deletion safety net; all 408 literal entries still resolve).
- **NOT deployed, NOT committed.** Deploy order when approved: backend first,
  then push the frontend to BOTH `embassy-portal-new-update` and
  `community-welfare-ui-update` (cwakuwait.com deploys from the latter only).
  `backup_onedrive.sh` still needs a Step 3c for `/data/embassy_forms` — the
  script is gitignored and lives on the server.

## 2026-07-12 — Website Advertisements module (homepage popup + banner)

- **Domain module, not monolith:** all logic in `app/domains/ads/` (core/schema/
  audit/media/service/routes), mirroring the hostel pattern; `server.py` got 62
  additive lines (guarded import, `FEATURE_ADVERTISEMENTS` env flag, `configure()`,
  `ensure_schema()` in `init_db()`, GET/POST dispatch tails, homepage payload hook
  in `render_public_home`, `__ADS_NAV_BUTTON__` in `MAIN_APP`).
- **Strictly admin-role only** (owner decision): every management page/API does an
  in-handler `role == 'admin'` check on top of `require_auth()` — operator/
  operator_special are 403'd despite route-level RBAC admitting them.
- **Statuses:** stored DRAFT/ACTIVE/PAUSED/ARCHIVED; SCHEDULED/EXPIRED derived at
  read time from `starts_at`/`ends_at` (UTC strings) — no background job, expiry
  cannot be missed. Archived rows can only be duplicated, never reactivated/edited.
- **content_version** (integer) bumps only on public-facing changes (incl. image
  uploads); browser dismissal keys are `cwa_ad_dismissed:<id>:<version>` (popup)
  and `cwa_ad_banner_dismissed:<id>:<version>` — a republished version re-shows.
- **XSS strategy:** the homepage renderer escapes nothing, so admin content is
  NEVER put in HTML tokens; one JSON payload (`ensure_ascii` + `<`→`<`) is
  injected as `window.CWA_ADS` and `static/js/site-ads.js` builds DOM with
  `textContent` only. URL validator allows only https:// or internal `/` paths.
- **Images:** JPEG/PNG/WebP only (SVG rejected), extension AND magic must agree,
  Pillow header-first dimension check (≤4000×4000, ≥400px wide, ≤16MP) before full
  decode; global `PIL.Image.MAX_IMAGE_PIXELS` deliberately untouched (OCR). Files
  live in `ad_uploads/` (`/data` on Render), generated names only in DB, additive
  replacement, no deletion in v1. `/ads/media/<name>` serves publicly with
  `Cache-Control: immutable` (names are unique per upload).
- **Single-active-per-placement:** activation 409s with a conflict list; explicit
  `confirm_conflict` pauses the other ad (audited `conflict_paused`). Optimistic
  locking via `expected_updated_at` (409 on stale save) — first such convention
  in the portal.
- **Timezone:** admins enter/view Asia/Kuwait (fixed UTC+3, no DST); one shared
  converter in `ads/core.py`; DB stores UTC strings comparable to
  `CURRENT_TIMESTAMP`.
- **Backup:** `backup_onedrive.sh` Step 3b additively tars + uploads `ad_uploads/`
  (all failures WARN-only; DB backup unaffected). In-process `do_backup()` untouched.
- **Kill-switch:** `FEATURE_ADVERTISEMENTS=0` → routes 404, nav hidden, homepage
  payload `null`; data and images preserved.
- Verified 2026-07-12: `py_compile` clean; `routes.py` 54/54 (5 new CHECKS);
  `ads_module.py` 24/24; `ads_workflow.py` 88/88 (localhost E2E, needs
  Pillow-enabled interpreter for the image-accept suite — stock macOS python
  lacks PIL and the suite SKIPs); `site_ads_logic.mjs` 26/26; `hostel_module.py`
  still green; flag-off boot verified ad-free. Interactive a11y (focus trap,
  Escape, restore) is manual-checklist — no browser automation in the test stack.
- Test artifacts left in local DB (like hostel): users `ads-smoke-operator`/
  `ads-smoke-opspecial`, archived `ADS-SMOKE*` ads, images in `ad_uploads/`.
- Route inventory NOT appended (matches hostel precedent — the baseline is a
  no-deletion safety net; new-module routes get smoke CHECKS instead).

## 2026-07-07 — Hostel / Nurse Accommodation Partner module (AJA Care)

- **Separate partner auth, not a staff role.** Staff RBAC (`can_access_admin_route`
  line ~5619) grants every authenticated `users`-table role a `/staff/my-cases` access
  floor. A `HOSTEL_PARTNER` role in `users` would inherit it. Decision: partner logins
  live in `hostel_partner_users` with PBKDF2 hashing (reusing `_nurse_hash_password_pbkdf2`),
  their own in-memory session dict and `hostel_session` cookie. Staff and partner
  sessions are mutually invalid on each other's endpoints (verified by E2E test).
- **Domain module, not more monolith.** All logic in `app/domains/hostel/`
  (core/schema/audit/auth/service/documents/partner_api/routes); `server.py` got only
  ~50 additive lines: guarded import, `configure()` injection, `ensure_schema()` in
  `init_db()`, one dispatch `elif` at the tail of `do_GET` and of `do_POST` (cannot
  shadow existing routes), 2 RBAC lines for community_desk, 3 nav links.
- **partner_id always from session**, never from request payloads. Downloads check
  ownership + `visible_to_partner` + status ACTIVE; all denials return the same 404
  message and are audited (`partner_access_denied`).
- **Uploads stricter than portal norm:** extension AND magic bytes must agree
  (PDF/JPG/PNG), 10 MB cap (portal norm is extension-OR-magic, 50 MB global only).
- **Cancellation is status-only** — file and row are kept for audit; `hostel_audit`
  is append-only.
- **AJA Care seeded** as `hostel_partners.partner_code = 'AJA_CARE'`; existing
  `FACILITY_VENDOR_DEFAULT = 'AJA Care'` string usage and AJA reconciliation left
  untouched (they serve a different workflow: phone reconciliation over facility_roster).
- **Git initialized locally** (was not a repo) with data/uploads ignored; baseline
  commit `addafd7` is the rollback point.
- Pre-existing, unrelated: `tests/smoke/grading_letter_pdf_layout.py` fails with
  `KeyError: 'relation_text'` on baseline too (test-script bug, not server).

## 2026-12-14 — Advertisement video: custom player + professional popup/banner layout
- Owner feedback: the video popup/banner looked "very basic" (native controls collided with the close button, black bars, long text pushed the button off screen).
- Native `controls` replaced by a custom player (both HomepageAds.tsx and site-ads.js): big play button, buffering spinner, "Tap for sound" pill, auto-hiding glass control bar (play/pause, time, seek, mute, full screen; iPhone falls back to video.webkitEnterFullscreen).
- Black bars replaced by a brand gradient plus the cover picture blurred behind the video.
- Layout adapts to the video's shape (`--ar` = width ÷ height from loadedmetadata, `data-orient`): portrait popup = video left + text panel right with the button pinned at the bottom; landscape or <760px = stacked. The video popup never collapses its description (the panel scrolls instead).
- Clicks inside the player no longer count as the "first click turns sound on" gesture; tapping the picture turns sound on directly.
- The shared CSS block is appended identically to globals.css and cwa-ui.css — keep the two copies in sync.
