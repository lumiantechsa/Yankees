# System Overview — Yankees Projects Operations Portal

## Purpose

A single operations system for Yankees Projects. It covers the journey from first enquiry to delivered project: capture, qualification, allocation, site visit, quotation, acceptance, delivery and reporting. This build is a **demonstration** on fictional data. Records live in the browser; the AI assistants are live, served by the portal's own backend routes, which call the OpenAI API. Messaging, telephony and the other integrations are simulated.

## Architecture

```
Browser (Next.js App Router client components)
│
├── UI: pages in src/app/(app)/*, shared components in src/components/*
│
├── Central store (Zustand + immer + persist)   src/lib/store/index.ts
│     • one source of truth for every record and action
│     • persisted to localStorage, key "yp-operations-portal"
│     • versioned schema (SCHEMA_VERSION); a version change reseeds
│     • corrupt JSON or invalid shape → discarded, fresh seed
│     • every mutation writes an activity entry, and notifications where relevant
│
├── AI actions (client)                            src/lib/ai/actions.ts
│     • build the relevant context from the store (enquiry, conversation,
│       settings, PM workload, catalogue, business snapshot…)
│     • POST it to /api/ai/<task>, then apply the validated result to the store
│
├── Engines (pure, deterministic, unit-tested)    src/lib/engines/*
│     scoring rules (finaliseAssessment) · quotation totals · metrics
│     message templates · seed-history generators
│
└── Seed data (fictional, deterministic)           src/lib/data/*

Portal server (Next.js route handlers, Node runtime)
│
├── POST /api/ai/<task>        src/app/api/ai/[task]/route.ts
│     same-origin check → per-IP rate limit → 400 KB body limit
│     → task definition (fixed instructions + strict JSON schema)  src/lib/server/ai-tasks.ts
│     → OpenAI client (key from env, retries, error mapping)       src/lib/server/openai.ts
│     → returns { data, model } only
│
└── GET /api/ai/status[?check=1]   configured? model? (optional live check); never the key

OpenAI Responses API   (store: false, structured outputs)
```

Tasks: `qualify`, `extract`, `draft-message`, `quote`, `assistant`, `receptionist`, `receptionist-caller`, `call-summary`, `visit-findings`.

The API key exists only in the server environment (`OPENAI_API_KEY`). Server modules import `server-only`, so bundling them into browser code fails the build. Customer-supplied text is passed to the model as clearly delimited, untrusted data, and the model's output is constrained by a strict JSON schema with enumerated ids (departments, project managers, catalogue items); the client then checks every id against the real records before using it.

A production version would also move record storage to an API and database (see *Simulated versus live*).

### Folder map

| Path | Contents |
|---|---|
| `src/config/branding.ts` | All brand settings: name, temporary logo, colours, Lumina Tech attribution |
| `src/app/login` | Simulated sign-in and demo entry with role choice |
| `src/app/(app)/*` | One folder per client-facing module (18 modules) |
| `src/app/print/quotation/[id]` | Customer-facing printable quotation |
| `src/components/ui` | shadcn-style primitives on Radix |
| `src/components/layout` | Sidebar, top bar, app shell, role-aware navigation (`nav.ts`) |
| `src/components/{enquiry,quotes,comms,dialogs,demo,charts,shared}` | Feature components |
| `src/lib/types.ts` | Domain model |
| `src/lib/server` | Server-only: OpenAI client, AI task definitions, request guards |
| `src/app/api/ai` | AI route handlers |
| `src/lib/ai` | Client-side AI calls, context builders, result types, connection status hook |
| `src/lib/data` | Seed builder, reference data (departments, suburbs, services), catalogue, default settings |
| `src/lib/demo/steps.ts` | The 16 presenter-guide steps |
| `tests/unit`, `tests/e2e` | Vitest and Playwright suites |

## Domain model (main records)

Customers · Enquiries (with qualification assessment, allocation and status/stage) · Appointments (site visits with checklists, findings, tentative/override state) · Quotations (lines, markup, discount, VAT, revisions, approval and lifecycle) · Projects (milestones, team, expenses, invoices, documents, photos, change orders, snags) · Tasks · Communications · Calls · Automations (with run history) · Employees · Departments · Notifications · Activity · Settings.

## AI capabilities (OpenAI)

| Capability | Context sent | What the model returns | What the portal does with it |
|---|---|---|---|
| **Qualification** | Enquiry, conversation, the 13 configured criteria and weights, service areas, departments, PM candidates with workload | A judgement per criterion (met, partial, missing, concern) with reasons, missing information, risks, departments, recommended PM, explanation | Applies the configured weights and thresholds to compute the 0–100 score and status (*Qualified* ≥ 75 by default, *Needs review*, *Awaiting information*, *Manual review*, *Potentially unsuitable*). Never rejects automatically |
| **Extraction** | The customer's reply and the enquiry | Budget range, address, suburb, start date, ownership, photographs, wall details, each with confidence | Updates the enquiry and highlights changed fields |
| **Allocation** | (part of qualification) | Primary and supporting departments; PM with reasons | Shown as a recommendation; staff approve or change it |
| **Message drafting** | Customer, enquiry, conversation, purpose, channel | Subject and body | Placed in the composer for editing; sending stays simulated |
| **Quotation draft** | Enquiry, site findings, the catalogue | Catalogue item ids and quantities, optional custom lines, notes | Prices come from the catalogue; custom lines are marked *AI estimate — verify*; the quotation engine computes totals, markup and VAT |
| **Business assistant** | A snapshot of current records (financials omitted without finance permission), the question and recent history | Answer, the data it was based on, record links, follow-up questions | Links are kept only if they match real records |
| **Receptionist** | Business details, services, areas, the transcript so far | Next receptionist line, whether the call is complete | Plays the call; a separate summary task captures the caller's details |
| **Site-visit findings** | Visit, enquiry, the PM's rough notes | Findings, outcome, follow-up actions | Pre-fills the completion form for review |

## Deterministic engines

| Engine | What it does |
|---|---|
| **Qualification rules** | `finaliseAssessment` turns the model's per-criterion judgements into the score, status and site-visit readiness using **Settings → Qualification**, so weights and thresholds stay under the business's control |
| **Quotation** | Calculates totals (lines, markup, discount, VAT, cost and margin) |
| **Metrics** | Dashboard KPIs, monthly series, project progress, financials, budget variance and schedule risk |
| **Communications** | Saved message templates (offered as *Insert saved template (no AI)*) and the scripted replies of the fictional customers |
| **Seed history** | Generates the historical assessments and quotations in the fictional dataset; new work uses OpenAI |

## Roles and permissions

Configured in **Settings → Permissions** (defaults below). Navigation, page access and actions all follow the matrix.

| Role | Modules | Approve quotes | Assign | Finance figures | Admin settings |
|---|---|---|---|---|---|
| Managing Director | All | ✓ | ✓ | ✓ | ✓ |
| Office Administrator | All except Financial Overview and Reports | — | ✓ | — | ✓ |
| Project Manager | Sales and operations modules plus the assistant | — | — | — | — |
| Team Member | Dashboard, Notifications, Projects, Tasks, Calendar (their own work) | — | — | — | — |

## Simulated versus live

The only external service this build connects to is the OpenAI API.

| Capability | In this demonstration | What would be live in production |
|---|---|---|
| Sign-in | Simulated; any credentials or **Enter Demo**. Not production security. | SSO or identity provider, MFA, server-side sessions, audit |
| Data storage | Browser `localStorage`, one user per browser | Hosted database with API, backups and access control |
| AI qualification, extraction, drafting, quotation, assistant, receptionist, site-visit write-ups | **Live**: OpenAI API via the portal's server, key in `OPENAI_API_KEY` | The same, with per-user authentication on the AI routes and usage monitoring |
| Customer messages (email, WhatsApp, SMS) | Recorded in the timeline only; never sent | Email provider and WhatsApp Business API |
| Customer replies | Scripted replies from the fictional customers, triggered by **Simulate Customer Reply** (the extraction of the reply is live AI) | Inbound webhooks |
| AI Receptionist | Live AI receptionist in a typed conversation; the caller is either you or an AI role-playing a fictional caller. No telephone line | Telephony and voice provider connected to the same assistant |
| Automations | Run in the background when the triggering action happens (e.g. an enquiry arrives, a milestone completes); results appear in activity, Communications and Notifications. Configuration is managed by Lumina Tech, not in the client portal | Scheduled or event-driven job runner |
| Integrations (accounting, calendar, storage, maps, etc.) | Not connected. Integration records remain in the data model; there is no client-facing configuration screen (OpenAI is configured through the server environment only) | OAuth connections to the chosen providers |
| Documents and photos | File names only (simulated uploads) | Object storage |
| Invoices and payments | Status changes only; no payment details collected | Accounting system integration |
| PDF quotation | Browser print to PDF | Server-rendered PDF and e-signature |

## Safety principles built in

- All people, companies and contact details are fictional (`example.com`/`example.net` domains, placeholder +27 numbers).
- AI outputs are labelled with the model that produced them (*OpenAI · model*), and every output is a draft or recommendation.
- The OpenAI key stays on the server; the browser never receives it.
- AI recommends and people decide: qualification, allocation, project manager, quotation approval and lost decisions need human action. Out-of-area or low-scoring enquiries go to manual review and are never auto-rejected.
- Destructive actions are confirmed or can be undone.
- Internal cost and margin never appear on customer-facing documents.
