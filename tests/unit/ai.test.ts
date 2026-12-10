import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildSeed } from "@/lib/data/seed";
import { CRITERIA } from "@/lib/data/reference";
import { finaliseAssessment } from "@/lib/engines/qualification";
import type { QualifyResult } from "@/lib/ai/types";
import { AI_TASKS } from "@/lib/ai/types";
import { TASKS } from "@/lib/server/ai-tasks";
import { generateJSON, aiConfig, DEFAULT_MODEL } from "@/lib/server/openai";
import { POST } from "@/app/api/ai/[task]/route";
import { GET } from "@/app/api/ai/status/route";

const KEY = "sk-test-SECRET-should-never-leak";
const state = buildSeed(new Date("2026-12-10T09:00:00+02:00"));
const sarah = state.enquiries.find((e) => e.id === "enq-sarah")!;

function okResponse(obj: unknown, model = "gpt-test") {
  return new Response(JSON.stringify({ model, status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(obj) }] }] }), { status: 200 });
}

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", KEY);
  vi.stubEnv("OPENAI_MODEL", "");
  vi.stubEnv("OPENAI_FAST_MODEL", "");
  vi.stubEnv("OPENAI_REASONING_EFFORT", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("server OpenAI client", () => {
  it("reads configuration from the environment", () => {
    expect(aiConfig()).toMatchObject({ configured: true, model: DEFAULT_MODEL, effort: "low" });
    vi.stubEnv("OPENAI_MODEL", "my-model");
    vi.stubEnv("OPENAI_FAST_MODEL", "my-fast");
    expect(aiConfig()).toMatchObject({ model: "my-model", fastModel: "my-fast" });
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(aiConfig().configured).toBe(false);
  });

  it("calls the Responses API with a strict JSON schema and the key only in the Authorization header", async () => {
    const fetchMock = vi.fn(async () => okResponse({ answer: "hi" }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await generateJSON<{ answer: string }>({ instructions: "sys", input: "data", schemaName: "t", schema: { type: "object" } });
    expect(r.data).toEqual({ answer: "hi" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ model: DEFAULT_MODEL, instructions: "sys", input: "data", store: false, reasoning: { effort: "low" }, text: { format: { type: "json_schema", name: "t", strict: true } } });
    expect(String(init.body)).not.toContain(KEY);
  });

  it("retries without the reasoning parameter if the model rejects it", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Unsupported parameter: 'reasoning.effort'", param: "reasoning.effort" } }), { status: 400 }))
      .mockResolvedValueOnce(okResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const r = await generateJSON<{ ok: boolean }>({ instructions: "s", input: "i", schemaName: "t", schema: {} });
    expect(r.data.ok).toBe(true);
    expect(JSON.parse(String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body)).reasoning).toBeUndefined();
  });

  it("maps OpenAI errors to safe messages", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: `Incorrect API key provided: ${KEY}` } }), { status: 401 })));
    await expect(generateJSON({ instructions: "s", input: "i", schemaName: "t", schema: {} })).rejects.toMatchObject({ code: "invalid_key" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "model_not_found", message: "nope" } }), { status: 404 })));
    await expect(generateJSON({ instructions: "s", input: "i", schemaName: "t", schema: {} })).rejects.toMatchObject({ code: "model_not_found" });
  });

  it("refuses to call OpenAI without a key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(generateJSON({ instructions: "s", input: "i", schemaName: "t", schema: {} })).rejects.toMatchObject({ code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// Strict structured outputs require every object to list all properties as required and forbid extras.
function assertStrict(schema: unknown, path = "$") {
  if (!schema || typeof schema !== "object") return;
  const s = schema as Record<string, unknown>;
  if (s.type === "object") {
    expect(s.additionalProperties, `${path} additionalProperties`).toBe(false);
    expect([...(s.required as string[])].sort(), `${path} required`).toEqual(Object.keys(s.properties as object).sort());
    for (const [k, v] of Object.entries(s.properties as object)) assertStrict(v, `${path}.${k}`);
  }
  if (s.items) assertStrict(s.items, `${path}[]`);
}

const samplePayload: Record<string, unknown> = {
  departments: state.departments.map((d) => ({ id: d.id, name: d.name })),
  pmCandidates: state.employees.filter((e) => e.appRole === "pm").map((e) => ({ id: e.id })),
  catalogue: state.catalogue.map((c) => ({ id: c.id })),
  text: "hello",
  purpose: "Follow-up",
  question: "How many enquiries?",
  company: { name: "Yankees Projects" },
  transcript: [],
  visit: {},
};

describe("AI task definitions", () => {
  it.each(AI_TASKS)("%s has a valid strict schema and fixed instructions", (task) => {
    const def = TASKS[task];
    assertStrict(def.schema(samplePayload));
    expect(def.instructions(samplePayload).length).toBeGreaterThan(100);
    expect(def.input(samplePayload).length).toBeGreaterThan(0);
  });

  it("constrains qualification ids to the real departments and candidates", () => {
    const schema = TASKS.qualify.schema(samplePayload) as { properties: Record<string, { enum?: unknown[] }> };
    expect(schema.properties.recommendedDepartmentId.enum).toEqual(state.departments.map((d) => d.id));
    expect(schema.properties.recommendedPmId.enum).toContain(null);
  });
});

describe("POST /api/ai/[task]", () => {
  const call = (task: string, body: unknown, headers: Record<string, string> = {}) =>
    POST(new Request(`http://localhost:3000/api/ai/${task}`, { method: "POST", body: JSON.stringify(body), headers: { host: "localhost:3000", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}`, ...headers } }), { params: Promise.resolve({ task }) });

  it("returns the model's JSON and never the key", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => okResponse({ subject: "Hi", body: "Dear Sarah" }, "gpt-x")));
    const res = await call("draft-message", { purpose: "Follow-up", channel: "Email", context: {}, signature: "Team" });
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ data: { subject: "Hi", body: "Dear Sarah" }, model: "gpt-x" });
    expect(text).not.toContain(KEY);
  });

  it("rejects cross-origin requests and unknown tasks", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await call("draft-message", { purpose: "x" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await call("nope", {})).status).toBe(404);
  });

  it("explains how to configure the key when it is missing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await call("extract", { text: "hello" });
    expect(res.status).toBe(503);
    expect((await res.json()).error.message).toMatch(/OPENAI_API_KEY/);
  });

  it("status endpoint reports configuration without exposing the key", async () => {
    const res = await GET(new Request("http://localhost:3000/api/ai/status"));
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ configured: true, model: DEFAULT_MODEL, provider: "OpenAI" });
    expect(text).not.toContain(KEY);
  });
});

describe("finaliseAssessment", () => {
  const ai = (over: Partial<QualifyResult> = {}): QualifyResult => ({
    criteria: CRITERIA.map((c) => ({ key: c.key, state: "met", detail: "ok" })),
    summary: "Kitchen renovation",
    provided: [],
    missing: [],
    concerns: [],
    outsideServiceArea: false,
    budgetSeverelyBelowGuideline: false,
    structuralAssessmentRequired: false,
    recommendedDepartmentId: "dep-res",
    supportingDepartmentId: "dep-arc",
    allocationReasons: ["Kitchens"],
    recommendedPmId: "emp-pm-daniel",
    pmReasons: ["Low workload"],
    recommendedAction: "Approve",
    explanation: "Good.",
    draftMessage: "Dear Sarah",
    ...over,
  });
  const withOwnership = { ...sarah, ownership: "Confirmed" as const, budgetMin: 180000, budgetMax: 250000 };

  it("scores with the configured weights and thresholds", () => {
    const a = finaliseAssessment(ai(), withOwnership, state.settings, state.departments, "gpt-x");
    expect(a.score).toBe(100);
    expect(a.status).toBe("Ready for qualification approval");
    expect(a.siteVisitReady).toBe(true);
    expect(a.model).toBe("gpt-x");
    expect(a.recommendedPmId).toBe("emp-pm-daniel");
  });

  it("treats missing criteria as missing and lowers the score", () => {
    const a = finaliseAssessment(ai({ criteria: [{ key: "service", state: "met", detail: "Kitchen" }] }), sarah, state.settings, state.departments, "gpt-x");
    expect(a.criteria).toHaveLength(CRITERIA.length);
    expect(a.score).toBeLessThan(state.settings.qualification.reviewThreshold);
    expect(a.status).toBe("Awaiting information");
    expect(a.siteVisitReady).toBe(false);
  });

  it("routes out-of-area enquiries to manual review, never rejection", () => {
    const a = finaliseAssessment(ai({ outsideServiceArea: true }), withOwnership, state.settings, state.departments, "gpt-x");
    expect(a.status).toBe("Potentially unsuitable");
  });

  it("drops department ids that do not exist", () => {
    const a = finaliseAssessment(ai({ recommendedDepartmentId: "dep-fake", supportingDepartmentId: "dep-res" }), withOwnership, state.settings, state.departments, "gpt-x");
    expect(a.recommendedDepartmentId).toBeUndefined();
    expect(a.supportingDepartmentId).toBe("dep-res");
  });
});
