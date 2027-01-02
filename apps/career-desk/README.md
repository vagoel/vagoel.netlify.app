# Career Desk V1

Private account-isolated candidate workspaces at `/tools/career-desk`. No personal
information belongs in this repository, deploy previews, test fixtures, browser
storage, telemetry or build-time configuration. All fixture names and jobs are
fictional. No Gmail, Apollo, paid AI API, applicant portal login, or auto-send.

## Architecture and activation

- Netlify Edge route and API verify the exact approved email identities
  independently, fail closed when configuration or identity is missing, and use
  no-store/strict CSP/CSRF checks. Never add the candidate to the site-wide
  owner allowlist or Netlify team. The owner uses team login. The collaborator uses Netlify Identity with Google sign-in as the sole onboarding method in the app; invite-only registration and provider-confirmed email are enforced. server-side verification of the provider session must return a confirmed account and its exact email from the private comma-separated allowlist. An absent provider confirmation fails closed, including a JWT-only fallback. A candidate sees only Career Desk and public tools.
- Production variables (configured **only after owner and candidate approval**):
  `CAREER_COLLABORATOR_EMAIL`, `CAREER_D1_ACCOUNT_ID`,
  `CAREER_D1_DATABASE_ID`, `CAREER_D1_TOKEN`. Existing
  `DLD_OWNER_EMAIL` remains unchanged. Enable Netlify Identity in the project, select invite-only registration, preserve email confirmation, enable the default Google external provider, and invite each separately approved email address only after its exact address is on the allowlist. The existing trial remains in the owner account. The owner-only Discovery operations menu lists confirmed, allowed identities with authorized tasks; operator selection is explicit and normal account operations cannot target another account. Only worker start, complete, blocker and formatted-file publication are permitted in the operator scope. A candidate may disable daily discovery; explicit requests remain eligible for processing. Remove revoked users from the allowlist as well as Identity. Do not enable public signup or add a Netlify team member. Create a dedicated free-tier database,
  apply `schema.sql` (existing deployments apply the additive `migrate-user-isolation.sql` separately before deploying this release), keep secrets server-side; do not put them in git.
- Repository interface is portable JSON records with revision-based CAS. The portfolio owner retains the legacy trial, and each confirmed invited account is scoped by its immutable provider subject. The database has a separate tenant-scoped table with compound keys for IDs, job canonical URLs and employer IDs; reads, updates, deletes, assets, discovery and exports all bind the subject server-side. No migration copies the owner’s private data into an invited account. Invitees start empty. Reusing an existing email with a different subject fails closed instead of rebinding the original workspace. The app has no password signup, login or recovery controls; the underlying provider may still support previously issued email/password credentials.
  D1 is one adapter; in-memory and SQLite contracts support testing and
  migration. Resume variants are stored as candidate-approved text, not raw
  uploaded documents. Optional portable JSON export of the workspace is private. Import a candidate profile as {schema:1,type:'career-desk-profile',profile:{...}} or from a workspace export. Profile replacement requires explicit confirmation; imported claims reset to unverified for candidate review.
- Orchestration: independent public web, permitted ATS feeds, direct company
  career pages -> source verification and canonical dedup -> requirement-level
  evidence match -> shortlist (5–10 maximum, fewer if weak) -> human selection ->
  evidence-grounded draft CV/cover/email -> explicit review and manual send.
  Re-check source availability before each shortlist. Geography, work authorization
  and seniority are profile inputs, not hardcoded; ambiguous eligibility is unknown.
  No login scraping; never invent metrics, job titles, credentials or dates.
- User manually provides or approves verified experience and the candidate's
  diagnosis of fit; match indicators are not hiring likelihoods or independently
  verified facts. A source marked open is an assertion from the source reviewer.
- Draft JSON can be imported into the selected job's editor, previewed and saved
  explicitly. DOCX/ZIP are generated locally. Print / Save PDF uses browser print.
  Mail composer link opens the user's configured mail handler; attachments are
  manual. No Gmail OAuth, draft creation API, or guaranteed Gmail web handler.

## Local verification

`npm ci && npm test && npm run build`. All data in tests is synthetic.
For multi-engine regression, run `CAREER_BROWSER=chromium node scripts/test-career-desk-browser.cjs` (also firefox and webkit, with Playwright installed or PLAYWRIGHT_PACKAGE set). Run `CAREER_BROWSER=chromium node scripts/test-career-desk-auth.cjs` (also firefox and webkit) to exercise OAuth login, invitation, wrong-email denial, cancellation and sign-out against a synthetic Identity provider using the production verifier. The server verifies the actual user session at the fixed site Identity endpoint, rather than trusting incomplete SDK claims (Netlify primitives issue #814). Both harnesses intercept every request and do not access production. Real authenticated two-account sign-in and D1 schema activation must be verified after the owner's separate approval.

## Discovery-first workflow (V1.1)
- First-time onboarding accepts **any one** of LinkedIn URL, professional summary, or a CV. CV files are extracted locally from PDF, DOCX or TXT/Markdown with strict size/text caps; raw files remain on the user's device. PDF.js is lazy-loaded behind the same private ACL. Scanned/unreadable PDFs fall back to paste. Role-track suggestions use the supplied CV and summary, not invented experience. Link-only or ambiguous intake queues profile analysis; if the public profile is inaccessible, it asks for additional information rather than guessing. Returning profiles with saved search preferences bypass onboarding.
- Selecting Find opportunities writes a durable private discovery request. The owner-only discovery worker starts/completes the request; the app publishes its checked results directly into the feed, with canonical URL and employer-ID deduplication and existing drafts/status preserved. The request and last completed search persist separately from the profile in the existing schema. No client access key, external CV upload, browser scraping, or extra model subscription is needed.
- The automatic job search is run by an authorized Dot automation, not an invisible browser script or paid API. The UI accurately shows queued, running, completed or blocked; requests wait until the next worker check. The worker reads current profile/preferences, verifies live employer sources, checks actual role/location requirements, stores 0–10 worthwhile results (never pads), and publishes source-check counts. User-facing match labels indicate research priority, not employability or verified qualification; candidate evidence remains unconfirmed unless reviewed. A saved search preference alone does not activate a worker. Run the end-to-end browser test and activate/verify the authorized Dot schedule after production deploy.

### Scan and application preparation

The For You page has one primary scan action, optional company and specific-job searches, and automatic private feed refresh. The weighted CV match averages required criteria: 100% for a full source-backed match, 25/50/75% for supported partial criteria, and 0% for a gap or unknown without support. Legacy linked context receives a provisional 50% until reassessed; revoked CV proof receives no credit. Partial credit requires verified evidence when explicitly assigned. Preferred requirements are separate, and any mandatory unknown/gap still prevents eligibility confirmation. The match score ranks active opportunities and is not a hiring probability. No percentage is shown when nothing has been assessed. Prepare application queues a selected-opportunity task for the owner-only Dot worker, using the existing durable discovery state. The worker returns a draft containing the chosen resume variant ID, tailored résumé, cover letter and email; the recipient remains blank. No outbound email or application is sent. Profile/opportunity revision checks prevent overwriting edits; existing drafts remain editable and portable via the More options menu. The worker needs an authenticated session and consumes the existing scheduled checks, not a paid model API.

### Original-template resume exports

Career Desk stores an editable DOCX separately from each extracted CV variant.
The original may be attached or replaced from the variant card; onboarding
keeps an editable DOCX (up to 600 KB) when supplied. A PDF-only or pasted CV
needs an explicit matching editable Word source to enable fidelity exports.
The source and completed Word/PDF pair are private records; the normal feed
returns only metadata. Workspace JSON is text and metadata, not a binary
document backup. Download the original and completed files separately.

The owner-only worker's **Formatted resume operations** lists application
drafts with an attached original. A pending item requires local document
preparation; the formatted pair is not a reconstruction from unstyled
Markdown. Use `scripts/format-career-resume.py source.docx --inspect` to list
paragraph slots locally, prepare an exact old/new span edit plan (no real
candidate data or plans in this repository), and run:

```
python3 scripts/format-career-resume.py source.docx --plan edits.json --output tailored.docx
```

Use small, role-specific edits and retain original formatting runs, headings,
tables, margins and styles. Do not invent facts or retain unsupported claims.
The helper preserves all non-body ZIP parts byte-for-byte, does not overwrite
the source and validates each exact replacement. Render the actual resulting
DOCX using an authorized on-device Word renderer (select local printing PDF
export, never an online conversion service); inspect every page and verify
font, colors, paper size, structure, legibility and text before publishing
the paired files. Publish both through the owner-only controls, verify the
matching job/draft/template fingerprints first. The endpoint rejects altered
styles/structural formatting, oversized documents, stale revisions, and
non-owner publication. If a source or renderer is unavailable, leave the
formatted export pending rather than generating a generic substitute.

A changed draft or editable source makes the previous formatted pair unavailable
until regenerated. The ZIP includes the validated matching .docx and .pdf
when ready, otherwise an explicitly labeled text-only draft. Cover letter
downloads retain the existing draft workflow. No document content is committed
to Git or transmitted to employers automatically.

### Mobile documents and private cloud renderer

The authenticated `/tools/career-desk/documents/<opportunity-id>/<filename>`
links return the actual stored bytes with exact MIME type, safe filename,
private/no-store caching, HEAD and single byte-range support. No Blob URL or
asynchronous browser download is needed. Resume and cover-letter Preview open the original authenticated inline PDF
in a new browser tab, including from Compare; no nested app viewer. Stale or pending resumes fail closed: Word and PDF controls remain
visible but disabled, never return a placeholder PDF. The application ZIP,
cover-letter DOCX, email text, and original template also have direct private
routes. Email subject/body can be copied individually or opened in the
user's native mail app; no Gmail account access or message sending.

For a Mac-independent private worker, use the selected original DOCX and
exact targeted edit plan with `scripts/format-career-resume.py` to preserve
all original style parts. Render the original and modified documents using
`scripts/render-career-resume-cloud.py --source <private-original.docx>
--word <private-tailored.docx> --source-sha256 <hash> --word-sha256 <hash>
--output-dir <new-private-output-directory>` on an authorized cloud machine
with the local LibreOffice and Poppler binaries. This command does not use
an online conversion service. It verifies hashes, A4/page size and pagination,
selectable nonempty page text, and produces PNGs of original and tailored
PDFs for comparison. Cloud fonts can differ from Word; the worker must review
both renderings and report any meaningful font or layout difference, never
claim pixel-perfect cross-renderer equivalence. Do not use a generic PDF for
an original-template export. Publish only the verified pair to Career Desk
using the existing authenticated worker UI, with revision and hash checks.
Keep all originals and outputs in the owner's private application or
restricted temporary worker storage; no public artifacts or CV source control.

### Quantitative fact retention

The authorized preparation worker selects a base CV and preserves complete
quantified statements (numbers, qualifications, dates, metrics, scope and
qualifiers) verbatim in their original context. It can tailor unquantified
wording and reorder intact statements in the draft. The server rejects
worker-generated drafts and formatted exports if a quantified statement is
missing, changed, duplicated as a new claim or invented. The downloadable Word
file must retain all original quantified paragraphs at the same positions.
For PDF, the private cloud renderer extracts actual text with Poppler and fails
closed if every protected statement cannot be verified; a valid PDF header by
itself is not evidence of text fidelity. PDFs still require page-by-page visual
review before the authorized worker publishes them. The rule is conservative:
it protects full statements rather than accepting a number in unrelated
context. It is not a semantic truth verifier, and any deliberate candidate
change to a quantified claim requires direct review. Existing published
artifacts are not rewritten by this change. No storage migration is required.

### Cover letter templates and private PDF exports

Profile & preferences offers the professional default and an optional
workspace-specific editable DOCX. A downloadable starter template includes a
standalone `{{cover_letter}}` paragraph (the complete letter, including
greeting and sign-off) and optional `{{candidate_name}}`, `{{headline}}`,
`{{contact}}`, `{{date}}`, `{{company}}`, `{{location}}`, and `{{role}}`
markers in the main Word document. Static header/footer design is preserved.
The same user can replace their custom file or switch back to the default;
already exported cover letters remain valid until edited or regenerated.
The optional contact line is user-provided; no login email or guessed contact
is used. Word is available from the generated source immediately. PDF becomes
available after the authorized cloud worker renders the matching Word source
offline with LibreOffice, verifies every paragraph with Poppler, visually
reviews all pages, and publishes against the exact draft hash, source SHA-256
and opportunity revision. The application pack includes both verified files
when ready. The native PDF preview uses authenticated same-origin HTTP ranges.
The copy action is separate from the email draft. No extra provider, storage
schema migration, or Mac dependency is introduced.

### Discovery search preferences

Each workspace profile may optionally store `searchPreferences: {sources: string[], broaderSearch: boolean, instructions: string}`. Legacy profiles default to no saved sources, broad search enabled and no extra instructions. The profile revision protects an active scan; edits are read on the next start. No database migration or secret is required. Daily and company discovery attempt every saved public source; specific-job checks and application preparation are independent. The private worker must obey the task bundle's discovery instructions (never send candidate details externally or bypass restrictions). A source-only scan requires explicit saved-source provenance on each returned vacancy. Result JSON includes `sourceCoverage: [{url, status: "checked"|"no-matches"|"blocked", matches, detail}]`, `instructionsApplied`, actual successfully checked `sourceCount`, plus optional `discoveredFrom` per opportunity. `checked` requires positive matching-listing count before deduplication; blocked sources require a reason and zero matches. The worker reports every saved source exactly once and must not claim a successful scan when none could be checked. The last scan receipt persists across later non-discovery tasks. Browser and server validate preferences; no app server makes arbitrary outbound requests, and workers must refuse non-public/unsafe URLs and redirects.
