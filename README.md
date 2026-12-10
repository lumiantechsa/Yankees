# Yankees Projects — Operations Portal

A working demonstration of an operations system for **Yankees Projects**, a construction, renovation and property-maintenance business in Cape Town. It covers the full journey: an enquiry arrives, is qualified, allocated, visited, quoted, accepted, and delivered as a project, with management reporting on top.

*Powered by Lumina Tech.*

> **Demonstration on fictional data.** All customers, staff, figures and messages are fictional. The AI assistants are **live and powered by the OpenAI API** (see *OpenAI configuration*). Everything else that would reach the outside world is simulated: no message is ever sent to a customer, no call is placed, and no other external account is connected. Authentication is simulated and is **not** production security.

## Quick start

Requires Node.js 20.9 or later (22 recommended).

```bash
npm install
npm run dev
```

Open http://localhost:3000, then click **Enter Demo** (choose a role first if you like).

The AI features need an OpenAI API key on the server. Locally, create `.env.local` (git-ignored) from the template and add your key:

```bash
cp .env.example .env.local
```

Without a key the portal still runs; every AI button then explains that OpenAI is not configured.

For a production build:

```bash
npm run build && npm run start
```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Production server, bound to `0.0.0.0:$PORT` (default 3000) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest): the OpenAI client, AI API routes and schemas, scoring rules and seed data. No network calls |
| `npm run test:e2e` | Playwright end-to-end tests. Starts a local mock of the OpenAI API (`tests/e2e/mock-openai.mjs`), then builds and starts the app on port 3200 pointed at it. No real OpenAI calls or credits |

## Deploying to Railway

The repository includes `railway.json`.

1. Create a Railway project and choose **Deploy from GitHub repo**.
2. Select this repository. Railway runs `npm ci && npm run build`, then `npm run start`.
3. Railway sets `PORT`, which the start script uses. The health check is `/login`.
4. Under **Settings → Networking**, generate a domain.
5. Add your OpenAI key (below), then redeploy.

The app needs no database. The only secret is the OpenAI API key.

## OpenAI configuration

### Adding the key in Railway

1. Open the Railway project and select the portal's service.
2. Open the **Variables** tab and click **New Variable**.
3. Name: `OPENAI_API_KEY`. Value: your key from https://platform.openai.com/api-keys.
4. Click **Add**, then deploy the staged change (Railway prompts you to **Deploy**).
5. Open `https://<your-domain>/api/ai/status?check=1` in a browser. It should return `"configured": true` and `"check": {"ok": true, ...}` with the model name. (This is a technical check for Lumina Tech; the client portal has no API or integration settings.)

### Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes | — | Your OpenAI API key. Read only on the server |
| `OPENAI_MODEL` | No | `gpt-5.6-terra` | Model for qualification, quotation, assistant, extraction and write-ups. If the connection check says the model is unavailable to your account, set a model your key can use |
| `OPENAI_FAST_MODEL` | No | same as `OPENAI_MODEL` | Model for the quick conversational turns (receptionist and role-played caller) |
| `OPENAI_REASONING_EFFORT` | No | `low` | `none`, `low`, `medium` or `high`. `none` omits the setting, for models that do not support reasoning |
| `OPENAI_BASE_URL` | No | `https://api.openai.com/v1` | Only for a compatible proxy or gateway |
| `AI_RATE_LIMIT_PER_MINUTE` | No | `40` | AI requests allowed per minute from one IP address |

### How the key is protected

- The key is read from the server environment by `src/lib/server/openai.ts`, which is marked `server-only`, so the build fails if any browser code imports it.
- The browser calls the portal's own routes (`/api/ai/<task>`). The server adds fixed instructions and an output schema, calls OpenAI with the key in the `Authorization` header, and returns only the result and the model name. The key never appears in a response, the page source or the JavaScript bundles; the automated tests check this.
- `/api/ai/status` reports whether a key is configured, never the key itself.
- The AI routes accept only same-origin requests, are rate-limited per IP and reject bodies over 400 KB.
- Requests are sent with `store: false`.

### What the AI does

| Feature | Where | What OpenAI does with the portal's data |
|---|---|---|
| Qualification | Enquiry → **Run AI Assessment**; **AI Qualification** (bulk) | Judges each configured criterion, lists missing information and risks, recommends departments and a project manager. The portal applies your weights and thresholds to compute the score |
| Reply extraction | **Simulate Customer Reply** | Reads the customer's reply and extracts budget, address, timeline, ownership, photographs and other fields, with confidence |
| Message drafting | Any message composer → **AI Draft Response** | Drafts the customer message from the enquiry, conversation and next step |
| Quotation drafting | Quotation → **AI Draft Quotation** | Selects catalogue items and quantities from the scope and site findings; any custom line is marked for verification. Totals, markup and VAT are calculated by the portal |
| Business assistant | **AI Business Assistant** | Answers questions from a snapshot of the live records (financial figures are left out for roles without finance access) and links the records it used |
| Receptionist | **AI Receptionist** | Holds the conversation as the receptionist, then summarises the call and captures the enquiry details |
| Site-visit write-up | Site visit → **Complete** → **Write up findings with AI** | Turns rough notes into findings, an outcome and follow-up actions |

Every AI output is a draft or recommendation that a person reviews. Nothing is sent, approved or rejected automatically.

### Cost and limits

Each AI action is one or a few OpenAI requests; a receptionist call is one request per turn. The AI routes have no user login (sign-in is simulated), so anyone who has the URL can use them within the rate limit. Set a **monthly budget** in your OpenAI project's settings, and keep the Railway URL private.

## Client-facing scope

Yankees Projects staff see only the business modules. Automation rules, workflow configuration, integration settings and API connection management are managed by Lumina Tech and are not part of the portal's interface: the former `/automations` and `/integrations` pages redirect to the dashboard. The automation logic and data are unchanged and still run in the background (acknowledgements, missing-information requests, allocation recommendations, visit reminders, quotation follow-ups, progress updates, staff notifications and management summaries); their results appear in each record's activity, in Communications and in Notifications.

## Using the demonstration

- **Demo Mode** (top bar) opens a 16-step guide through the whole sales story. Each step opens the right screen. The guide can be hidden while screen-sharing.
- **Settings → Demo** loads the primary scenario (Sarah Mitchell) or the secondary scenario (Michael Adams), or resets all data.
- **Role switching**: use the profile menu (top right) to switch between Managing Director, Office Administrator, Project Manager and Team Member. Navigation and permitted actions change with the role.
- Data is stored in the browser's `localStorage`. It persists across reloads, is versioned, and resets itself if it becomes corrupted.

See [DEMO_GUIDE.md](DEMO_GUIDE.md) for the meeting script, [SYSTEM_OVERVIEW.md](SYSTEM_OVERVIEW.md) for the architecture, and [TEST_RESULTS.md](TEST_RESULTS.md) for the latest verification run.

## Branding

Branding is configured in one place: `src/config/branding.ts`.

The Yankees Projects website could not be reached while this was built, so the logo is a **temporary text monogram** ("YP") in a navy, steel-blue and amber palette. To apply the official identity:

1. Put the logo in `public/brand/`.
2. Set `logo.src` and `logo.temporary: false`.
3. Update the colour tokens.

Lumina Tech attribution appears only in the sidebar footer, on the login screen and under **Settings → About**.

## Tech stack

Next.js 16 (App Router, route handlers for the AI API) · OpenAI Responses API with structured outputs · React 19 · TypeScript · Tailwind CSS 4 · Radix primitives (shadcn-style components) · Lucide icons · Recharts · dnd-kit · Zustand (persisted, versioned store) · date-fns · sonner · Vitest · Playwright.
