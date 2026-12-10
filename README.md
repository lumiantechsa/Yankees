# Yankees Projects — Operations Portal

A working demonstration of an operations system for **Yankees Projects**, a construction, renovation and property-maintenance business in Cape Town. It covers the full journey: an enquiry arrives, is qualified, allocated, visited, quoted, accepted, and delivered as a project, with management reporting on top.

*Powered by Lumina Tech.*

> **Demonstration only.** All customers, staff, figures and messages are fictional. All AI features and integrations are simulated in the browser. No message is ever sent, no call is placed, and nothing connects to an external service. Authentication is simulated and is **not** production security.

## Quick start

Requires Node.js 20.9 or later (22 recommended).

```bash
npm install
npm run dev
```

Open http://localhost:3000, then click **Enter Demo** (choose a role first if you like).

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
| `npm test` | Unit tests (Vitest) for the qualification, extraction, allocation, quotation and assistant engines |
| `npm run test:e2e` | Playwright end-to-end tests. Builds and starts the app on port 3200, or set `E2E_BASE_URL` to test a running instance |

## Deploying to Railway

The repository includes `railway.json`.

1. Create a Railway project and choose **Deploy from GitHub repo**.
2. Select this repository. Railway runs `npm ci && npm run build`, then `npm run start`.
3. Railway sets `PORT`, which the start script uses. The health check is `/login`.
4. Under **Settings → Networking**, generate a domain.

The app needs no environment variables, database or secrets.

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

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Radix primitives (shadcn-style components) · Lucide icons · Recharts · dnd-kit · Zustand (persisted, versioned store) · date-fns · sonner · Vitest · Playwright.
