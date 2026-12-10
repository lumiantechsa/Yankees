# Test Results

Run on 10 Dec 2026 against commit on branch `claude/sharp-newton-9r1904`, in Node 22, Chromium (Playwright 1.63), timezone Africa/Johannesburg.

## Summary

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | ✅ Pass, no errors |
| Lint | `npm run lint` | ✅ Pass, no errors or warnings |
| Unit tests | `npm test` | ✅ 10 / 10 passed |
| Production build | `npm run build` | ✅ Pass, 26 routes (21 static, 5 dynamic) |
| End-to-end tests | `npm run test:e2e` (against the production build) | ✅ 13 / 13 passed |
| Console-error sweep | Scripted visit of every module as Office Administrator and Managing Director, plus project tabs, quotation detail, all calendar views, assistant, receptionist, automations and the Team Member role | ✅ No console errors or uncaught exceptions |
| Desktop layout | Screenshots at 1440 × 900 and 1280 × 800 | ✅ No horizontal overflow; KPI labels wrap rather than truncate |
| Mobile layout | iPhone 13 and Pixel 7 emulation | ✅ No horizontal overflow on dashboard, enquiry, project, quotation, customer, pipeline or finance pages; navigation in a slide-out drawer |

## Unit tests (Vitest)

`tests/unit/engines.test.ts`:
- The seed matches the volumes in the brief, and every record reference resolves (referential integrity).
- Sarah Mitchell's first assessment flags the missing information, and the simulated reply is extracted into fields.
- On reassessment Sarah scores at least 75 and is ready for approval. The recommendation is Residential Renovations supported by Architectural, with the structural assessment still flagged. The workload-aware PM recommendation is Daniel van Wyk. The AI draft quotation total falls in the expected range.
- Michael Adams is not ready for a site visit, with budget, scope, start date and ownership missing; his reply is extracted correctly.

`tests/unit/assistant.test.ts`:
- Every suggested question gets a data-based answer.
- Customer lookup links the right records.
- Unrelated questions fall back to guidance.

## End-to-end tests (Playwright)

| Spec | Covers |
|---|---|
| `primary-scenario.spec.ts` | The full Sarah Mitchell journey: assess → send request → simulated reply and extraction → reassess (score ≥ 75) → approve qualification → department allocation (Residential Renovations, supported by Architectural) → book visit → complete visit → AI draft quotation → save → submit → switch to Director → approve → send → accept → create project → data persists after reload. Asserts no console errors. |
| `secondary-scenario.spec.ts` | Michael Adams: the qualification warning appears; *Save as tentative* works; *Override* is disabled until a reason is given, then books the visit. |
| `roles.spec.ts` | A Team Member cannot reach Financial Overview and has reduced navigation; a Director sees every module; corrupt or invalid saved data is discarded and the app recovers. |
| `modules.spec.ts` | All 20 navigation modules render without console errors; the assistant answers; a receptionist call creates a telephone enquiry; dragging a pipeline card moves it to another stage; Demo Mode advances. |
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
