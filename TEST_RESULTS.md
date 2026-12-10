# Test Results

Run on 10 Dec 2026 against commit on branch `claude/sharp-newton-9r1904`, in Node 22, Chromium (Playwright 1.63), timezone Africa/Johannesburg.

## Summary

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | ✅ Pass, no errors |
| Lint | `npm run lint` | ✅ Pass, no errors or warnings |
| Unit tests | `npm test` | ✅ 28 / 28 passed |
| Production build | `npm run build` | ✅ Pass, including the `/api/ai/[task]` and `/api/ai/status` route handlers |
| API key exposure | E2E test collects every HTML, JS, CSS and JSON response the browser receives; build output searched for the test key | ✅ The key appears in no response, bundle or status payload |
| End-to-end tests | `npm run test:e2e` (against the production build) | ✅ 20 / 20 passed |
| Console-error sweep | Scripted visit of every module as Office Administrator and Managing Director, plus project tabs, quotation detail, all calendar views, assistant, receptionist and the Team Member role | ✅ No console errors or uncaught exceptions |
| Desktop layout | Screenshots at 1440 × 900 and 1280 × 800 | ✅ No horizontal overflow; KPI labels wrap rather than truncate |
| Mobile layout | iPhone 13 and Pixel 7 emulation | ✅ No horizontal overflow on dashboard, enquiry, project, quotation, customer, pipeline or finance pages; navigation in a slide-out drawer |

## How AI is tested

Automated tests never call the real OpenAI API and spend no credits.

- **Unit tests** replace `fetch` and check the exact request sent to OpenAI.
- **End-to-end tests** run `tests/e2e/mock-openai.mjs`, a local server that imitates the Responses API: it requires the test key, and answers each task's schema with plausible output derived from the request's input. The production build is started with `OPENAI_BASE_URL` pointing at it, so the whole path (browser → portal API → OpenAI client → response handling → store) is exercised.

The live OpenAI connection must be confirmed after deployment at `/api/ai/status?check=1`, because this environment has no OpenAI key.

## Unit tests (Vitest)

`tests/unit/ai.test.ts` (23 tests):
- Configuration: the default model, the `OPENAI_MODEL`, `OPENAI_FAST_MODEL` and reasoning-effort overrides; not configured without a key.
- Request shape: Responses API endpoint, the key only in the `Authorization` header, strict JSON schema, `store: false`; parsing of `output_text` and of `output` content; refusals and incomplete responses.
- Error handling: retry without reasoning when a model rejects it, invalid key, unknown model, quota, and no network call at all when the key is missing.
- Every task's schema is a valid strict schema (all properties required, no additional properties); qualification enumerates only the real department and PM ids.
- Routes: `/api/ai/<task>` returns `{data, model}` and never the key; 403 for cross-origin requests; 404 for unknown tasks; 503 with an `OPENAI_API_KEY` instruction when unconfigured; `/api/ai/status` never includes the key.
- Scoring rules: the model's per-criterion judgements become the score and status through the configured weights and thresholds; out-of-area and very-low-budget enquiries go to *Potentially unsuitable* for review, never rejection; invalid department ids are dropped.

`tests/unit/engines.test.ts` (5 tests):
- The seed matches the volumes in the brief, and every record reference resolves (referential integrity).
- The seed-history generators produce consistent assessments, PM ranking and quotation totals.

## End-to-end tests (Playwright)

| Spec | Covers |
|---|---|
| `ai.spec.ts` | The key never reaches the browser; `/api/ai/status?check=1` reports the configured model and a successful check; the composer produces an AI draft; bulk assessment on **AI Qualification**; cross-origin AI requests are refused. |
| `primary-scenario.spec.ts` | The full Sarah Mitchell journey through the AI routes: AI assessment (badge shows the model) → send request → simulated reply and AI extraction → reassess (score ≥ 75) → approve qualification → department allocation (Residential Renovations, supported by Architectural) → book visit → complete visit with AI-written findings → AI draft quotation → save → submit → switch to Director → approve → send → accept → create project → data persists after reload. Asserts no console errors. |
| `secondary-scenario.spec.ts` | Michael Adams: the qualification warning appears; *Save as tentative* works; *Override* is disabled until a reason is given, then books the visit. |
| `roles.spec.ts` | A Team Member cannot reach Financial Overview and has reduced navigation; a Director sees every module; corrupt or invalid saved data is discarded and the app recovers. |
| `modules.spec.ts` | All 18 navigation modules render without console errors; automation and integration pages are absent from navigation, settings and permissions and redirect to the dashboard; background automations still record their results (acknowledgement in the enquiry's activity, notifications); Demo Mode walks all 16 steps with Next, then Previous, *All steps* and *Reset scenario*, with no console errors; the AI assistant answers with links to real records (invalid links are dropped); an AI receptionist call is summarised and creates a telephone enquiry; dragging a pipeline card moves it to another stage. |
| `mobile.spec.ts` | Dashboard and enquiry detail on a Pixel 7 with no horizontal overflow. |

## Issues found and fixed during testing

| Issue | Fix |
|---|---|
| AI Business Assistant crashed in current Chromium, where `scrollIntoView` returns a Promise that a `useEffect` was returning | Effect body wrapped in a block |
| A site-visit booking with no employee selected showed the qualification warning, and then the *Override* button silently did nothing | Fields are validated before the warning is shown |
| Corrupt JSON in `localStorage` left the app on the loading screen | Storage wrapper discards unreadable data and reseeds |
| KPI labels truncated at 1280px | Labels wrap to two lines |
| Enquiry header squeezed beside its action buttons on phones | Header stacks on small screens |
| 16 React Compiler lint errors (impure `Date.now()` during render, ref access during render, memoisation) | Replaced with a `useNow()` hook, lazy state initialisers and plain computations |

## Not covered by automated tests

- Visual appearance beyond screenshots reviewed by eye.
- Browsers other than Chromium.
- Railway deployment itself (the config is included but was not deployed from this environment).
- Calls to the real OpenAI API, and the quality of real model output. Confirm with `/api/ai/status?check=1` and a run through the demo after setting `OPENAI_API_KEY`.
