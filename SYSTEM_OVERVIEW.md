# System Overview — Yankees Projects Operations Portal

## Purpose

A single operations system for Yankees Projects. It covers the journey from first enquiry to delivered project: capture, qualification, allocation, site visit, quotation, acceptance, delivery and reporting. This build is a **demonstration**. It runs entirely in the browser on fictional data, and every AI capability and integration is simulated.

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
├── Engines (pure, deterministic, unit-tested)    src/lib/engines/*
│     qualification · extraction · allocation · communications
│     quotation · metrics · assistant
│
└── Seed data (fictional, deterministic)           src/lib/data/*
```

There is no backend. A production version would replace the store's persistence with an API and database, and replace the engines' simulated AI with model calls (see *Simulated versus live*).

### Folder map

| Path | Contents |
|---|---|
| `src/config/branding.ts` | All brand settings: name, temporary logo, colours, Lumina Tech attribution |
| `src/app/login` | Simulated sign-in and demo entry with role choice |
| `src/app/(app)/*` | One folder per module (21 modules) |
| `src/app/print/quotation/[id]` | Customer-facing printable quotation |
| `src/components/ui` | shadcn-style primitives on Radix |
| `src/components/layout` | Sidebar, top bar, app shell, role-aware navigation (`nav.ts`) |
| `src/components/{enquiry,quotes,comms,dialogs,demo,charts,shared}` | Feature components |
| `src/lib/types.ts` | Domain model |
| `src/lib/data` | Seed builder, reference data (departments, suburbs, services), catalogue, default settings |
| `src/lib/demo/steps.ts` | The 16 presenter-guide steps |
| `tests/unit`, `tests/e2e` | Vitest and Playwright suites |

## Domain model (main records)

Customers · Enquiries (with qualification assessment, allocation and status/stage) · Appointments (site visits with checklists, findings, tentative/override state) · Quotations (lines, markup, discount, VAT, revisions, approval and lifecycle) · Projects (milestones, team, expenses, invoices, documents, photos, change orders, snags) · Tasks · Communications · Calls · Automations (with run history) · Employees · Departments · Notifications · Activity · Settings.

## Key engines

| Engine | What it does |
|---|---|
| **Qualification** | Scores an enquiry from 0 to 100 against 13 configurable, weighted criteria: budget, location and service area, scope, timeline, authority/ownership, photographs, contact details and others. It lists missing information, flags risks (for example structural work), and recommends one of: *Qualified* (score ≥ 75 by default), *Needs review*, *Awaiting information* or *Manual review*. It never rejects automatically. |
| **Extraction** | Parses a customer reply (simulated) into structured fields: budget range, address and suburb, start date, ownership, photographs, wall details. It reports each field and how confident it is. |
| **Allocation** | Recommends primary and supporting departments from the service and scope (for example, wall removal adds Architectural Design and Assessment). It recommends a project manager by department fit, area and current workload percentage. |
| **Communications** | Fills message templates (placeholders such as `{{first}}`, `{{budget}}`, `{{quoteRef}}`), picks the right draft for the situation, and simulates customer replies. |
| **Quotation** | Calculates totals (lines, markup, discount, VAT, cost and margin). The *AI draft* assembles catalogue lines from the enquiry and site findings. |
| **Metrics** | Dashboard KPIs, monthly series, project progress, financials, budget variance and schedule risk. |
| **Assistant** | Detects the intent of a question and answers it from the live records. Every answer gives the data it was based on and links to the records. |

## Roles and permissions

Configured in **Settings → Permissions** (defaults below). Navigation, page access and actions all follow the matrix.

| Role | Modules | Approve quotes | Assign | Finance figures | Admin settings |
|---|---|---|---|---|---|
| Managing Director | All | ✓ | ✓ | ✓ | ✓ |
| Office Administrator | All except Financial Overview and Reports | — | ✓ | — | ✓ |
| Project Manager | Sales and operations modules plus the assistant | — | — | — | — |
| Team Member | Dashboard, Notifications, Projects, Tasks, Calendar (their own work) | — | — | — | — |

## Simulated versus live

Nothing in this build connects to an external service.

| Capability | In this demonstration | What would be live in production |
|---|---|---|
| Sign-in | Simulated; any credentials or **Enter Demo**. Not production security. | SSO or identity provider, MFA, server-side sessions, audit |
| Data storage | Browser `localStorage`, one user per browser | Hosted database with API, backups and access control |
| AI qualification, extraction, quotation draft, assistant | Deterministic rules and templates in the browser, labelled *Simulated* | Language-model calls with human approval kept in the workflow |
| Customer messages (email, WhatsApp, SMS) | Recorded in the timeline only; never sent | Email provider and WhatsApp Business API |
| Customer replies | Generated by **Simulate reply** buttons | Inbound webhooks |
| AI Receptionist | Scripted call transcripts | Telephony and voice-AI provider |
| Automations | Rules run on demand by **Run test** | Scheduled or event-driven job runner |
| Integrations (accounting, calendar, storage, maps, etc.) | Configuration screens marked *Simulated*, *Not connected* or *Planned*; no credentials accepted | OAuth connections to the chosen providers |
| Documents and photos | File names only (simulated uploads) | Object storage |
| Invoices and payments | Status changes only; no payment details collected | Accounting system integration |
| PDF quotation | Browser print to PDF | Server-rendered PDF and e-signature |

## Safety principles built in

- All people, companies and contact details are fictional (`example.com`/`example.net` domains, placeholder +27 numbers).
- AI recommends and people decide: qualification, allocation, project manager, quotation approval and lost decisions need human action. Out-of-area or low-scoring enquiries go to manual review and are never auto-rejected.
- Destructive actions are confirmed or can be undone.
- Internal cost and margin never appear on customer-facing documents.
