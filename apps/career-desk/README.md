# Career Desk V1

Private shared candidate workspace at `/tools/career-desk`. No personal
information belongs in this repository, deploy previews, test fixtures, browser
storage, telemetry or build-time configuration. All fixture names and jobs are
fictional. No Gmail, Apollo, paid AI API, applicant portal login, or auto-send.

## Architecture and activation

- Netlify Edge route and API verify both exact allowed email identities
  independently, fail closed when either identity is missing, and use
  no-store/strict CSP/CSRF checks. Never add the candidate to the site-wide
  owner allowlist or Netlify team. The owner uses team login. The collaborator uses Netlify Identity, enforced invite-only with email confirmation; server-side getUser() must return a confirmed account and its exact email. An absent provider confirmation fails closed, including a JWT-only fallback. A candidate sees only Career Desk and public tools.
- Production variables (configured **only after owner and candidate approval**):
  `CAREER_COLLABORATOR_EMAIL`, `CAREER_D1_ACCOUNT_ID`,
  `CAREER_D1_DATABASE_ID`, `CAREER_D1_TOKEN`. Existing
  `DLD_OWNER_EMAIL` remains unchanged. Enable Netlify Identity in the project, select invite-only registration, preserve email confirmation, and invite the separately approved collaborator address only after production sign-in callback deployment. Do not enable public signup or add a Netlify team member. Create a dedicated free-tier database,
  apply `schema.sql`, keep secrets server-side; do not put them in git.
- Repository interface is portable JSON records with revision-based CAS.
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
For multi-engine regression, run `CAREER_BROWSER=chromium node scripts/test-career-desk-browser.cjs` (also firefox and webkit, with Playwright installed or PLAYWRIGHT_PACKAGE set). Run `CAREER_BROWSER=chromium node scripts/test-career-desk-auth.cjs` (also firefox and webkit) to exercise login, invitation, wrong-email denial and sign-out against a synthetic Identity provider. Both harnesses intercept every request and do not access production. Real authenticated two-account sign-in and D1 schema activation must be verified after the owner's separate approval.

## Discovery-first workflow (V1.1)
- First-time onboarding accepts **any one** of LinkedIn URL, professional summary, or a CV. CV files are extracted locally from PDF, DOCX or TXT/Markdown with strict size/text caps; raw files remain on the user's device. PDF.js is lazy-loaded behind the same private ACL. Scanned/unreadable PDFs fall back to paste. Role-track suggestions use the supplied CV and summary, not invented experience. Link-only or ambiguous intake queues profile analysis; if the public profile is inaccessible, it asks for additional information rather than guessing. Returning profiles with saved search preferences bypass onboarding.
- Selecting Find opportunities writes a durable private discovery request. The owner-only discovery worker starts/completes the request; the app publishes its checked results directly into the feed, with canonical URL and employer-ID deduplication and existing drafts/status preserved. The request and last completed search persist separately from the profile in the existing schema. No client access key, external CV upload, browser scraping, or extra model subscription is needed.
- The automatic job search is run by an authorized Dot automation, not an invisible browser script or paid API. The UI accurately shows queued, running, completed or blocked; requests wait until the next worker check. The worker reads current profile/preferences, verifies live employer sources, checks actual role/location requirements, stores 0–10 worthwhile results (never pads), and publishes source-check counts. User-facing match labels indicate research priority, not employability or verified qualification; candidate evidence remains unconfirmed unless reviewed. A saved search preference alone does not activate a worker. Run the end-to-end browser test and activate/verify the authorized Dot schedule after production deploy.

### Scan and application preparation

The For You page has one primary scan action, optional company and specific-job searches, and automatic private feed refresh. A selected opportunity shows coverage of required criteria with CV-linked context distinguished from candidate-confirmed evidence. The percentage measures documented coverage, not likelihood of being hired or eligibility. No percentage is shown if nothing is reviewed or linked. Prepare application queues a selected-opportunity task for the owner-only Dot worker, using the existing durable discovery state. The worker returns a draft containing the chosen resume variant ID, tailored résumé, cover letter and email; the recipient remains blank. No outbound email or application is sent. Profile/opportunity revision checks prevent overwriting edits; existing drafts remain editable and portable via the More options menu. The worker needs an authenticated session and consumes the existing scheduled checks, not a paid model API.
