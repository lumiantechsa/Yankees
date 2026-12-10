import "server-only";

/**
 * Server-side OpenAI client.
 *
 * The API key is read from the OPENAI_API_KEY environment variable at request
 * time and is only ever used in this module, which can never be bundled into
 * browser code (enforced by the `server-only` import). No key, prompt or raw
 * OpenAI response is sent to the browser — only the validated JSON result.
 *
 * Environment variables:
 *   OPENAI_API_KEY          required — your OpenAI secret key
 *   OPENAI_MODEL            optional — model for analysis tasks (default below)
 *   OPENAI_FAST_MODEL       optional — model for conversational turns (defaults to OPENAI_MODEL)
 *   OPENAI_REASONING_EFFORT optional — "low" (default), "medium", "high", or "none" to omit
 *   OPENAI_BASE_URL         optional — defaults to https://api.openai.com/v1
 */

export const DEFAULT_MODEL = "gpt-5.6-terra";

export interface AIConfig {
  configured: boolean;
  model: string;
  fastModel: string;
  effort: string | null;
  baseUrl: string;
}

export function aiConfig(): AIConfig {
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
  const effort = process.env.OPENAI_REASONING_EFFORT?.trim().toLowerCase() || "low";
  return {
    configured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    model,
    fastModel: process.env.OPENAI_FAST_MODEL?.trim() || model,
    effort: effort === "none" ? null : effort,
    baseUrl: (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
  };
}

function apiKey() {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new AIError(503, "not_configured", "OpenAI is not configured. Set the OPENAI_API_KEY environment variable on the server (for Railway: Variables → OPENAI_API_KEY) and redeploy.");
  return key;
}

export class AIError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export type JSONSchema = Record<string, unknown>;

export interface GenerateOptions {
  /** System-level instructions. Fixed per task on the server; never supplied by the browser. */
  instructions: string;
  /** User input (task data). Treated as data by the instructions. */
  input: string;
  schemaName: string;
  schema: JSONSchema;
  fast?: boolean;
  maxOutputTokens?: number;
}

export interface GenerateResult<T> {
  data: T;
  model: string;
  usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
}

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504]);

/** Call the Responses API with a strict JSON schema and return the parsed object. */
export async function generateJSON<T>(opts: GenerateOptions): Promise<GenerateResult<T>> {
  const cfg = aiConfig();
  const key = apiKey();
  const model = opts.fast ? cfg.fastModel : cfg.model;

  const body: Record<string, unknown> = {
    model,
    instructions: opts.instructions,
    input: opts.input,
    text: { format: { type: "json_schema", name: opts.schemaName, schema: opts.schema, strict: true } },
    max_output_tokens: opts.maxOutputTokens ?? 4000,
    store: false,
  };
  if (cfg.effort) body.reasoning = { effort: cfg.effort };

  let attempt = 0;
  let droppedReasoning = false;
  for (;;) {
    attempt += 1;
    const res = await postJSON(`${cfg.baseUrl}/responses`, key, body);
    if (res.ok) return { data: parseOutput<T>(res.json), model: String((res.json as { model?: string }).model ?? model), usage: (res.json as { usage?: GenerateResult<T>["usage"] }).usage };

    const err = (res.json as { error?: { message?: string; code?: string; param?: string; type?: string } } | null)?.error;
    // Some models do not accept a reasoning effort — retry once without it.
    if (res.status === 400 && !droppedReasoning && body.reasoning && /reasoning/i.test(`${err?.param ?? ""} ${err?.message ?? ""}`)) {
      delete body.reasoning;
      droppedReasoning = true;
      continue;
    }
    if (RETRYABLE.has(res.status) && attempt < 3 && err?.code !== "insufficient_quota") {
      await new Promise((r) => setTimeout(r, 800 * attempt));
      continue;
    }
    throw toAIError(res.status, err, model);
  }
}

async function postJSON(url: string, key: string, body: unknown, timeoutMs = 120_000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    let json: unknown = null;
    try {
      json = await r.json();
    } catch {
      json = null;
    }
    return { ok: r.ok, status: r.status, json };
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new AIError(504, "timeout", "OpenAI did not respond in time. Please try again.");
    throw new AIError(502, "network", "Could not reach OpenAI from the server. Check the server's outbound network access.");
  } finally {
    clearTimeout(timer);
  }
}

function toAIError(status: number, err: { message?: string; code?: string } | undefined, model: string): AIError {
  const code = err?.code ?? "openai_error";
  if (status === 401) return new AIError(502, "invalid_key", "OpenAI rejected the API key. Check OPENAI_API_KEY on the server.");
  if (code === "insufficient_quota") return new AIError(502, code, "The OpenAI account has no remaining quota. Check billing on the OpenAI platform.");
  if (status === 429) return new AIError(429, "rate_limited", "OpenAI rate limit reached. Please wait a moment and try again.");
  if (status === 404 || code === "model_not_found") return new AIError(502, "model_not_found", `The model "${model}" is not available to this API key. Set OPENAI_MODEL to a model your account can use.`);
  // OpenAI error messages never contain the key; pass a trimmed version through for diagnosis.
  return new AIError(502, code, `OpenAI request failed (${status})${err?.message ? `: ${err.message.slice(0, 300)}` : ""}`);
}

interface ResponsesOutput {
  status?: string;
  incomplete_details?: { reason?: string };
  output_text?: string;
  output?: { type?: string; content?: { type?: string; text?: string; refusal?: string }[] }[];
}

function parseOutput<T>(json: unknown): T {
  const r = json as ResponsesOutput;
  if (r?.status === "incomplete") {
    throw new AIError(502, "incomplete", r.incomplete_details?.reason === "max_output_tokens" ? "The AI response was cut short. Please try again." : "The AI response was incomplete. Please try again.");
  }
  let text = typeof r?.output_text === "string" ? r.output_text : "";
  if (!text) {
    for (const item of r?.output ?? []) {
      if (item.type !== "message") continue;
      for (const c of item.content ?? []) {
        if (c.type === "refusal") throw new AIError(422, "refusal", c.refusal || "The model declined this request.");
        if (c.type === "output_text" && c.text) text += c.text;
      }
    }
  }
  if (!text) throw new AIError(502, "empty", "OpenAI returned an empty response. Please try again.");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AIError(502, "bad_json", "OpenAI returned a response that could not be read. Please try again.");
  }
}

/** Verify the key and model by retrieving the model record. Never returns the key. */
export async function checkConnection(): Promise<{ ok: boolean; message: string }> {
  const cfg = aiConfig();
  if (!cfg.configured) return { ok: false, message: "OPENAI_API_KEY is not set on the server." };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const models = Array.from(new Set([cfg.model, cfg.fastModel]));
    for (const m of models) {
      const r = await fetch(`${cfg.baseUrl}/models/${encodeURIComponent(m)}`, { headers: { Authorization: `Bearer ${apiKey()}` }, signal: ctrl.signal, cache: "no-store" });
      if (r.status === 401) return { ok: false, message: "OpenAI rejected the API key." };
      if (r.status === 404) return { ok: false, message: `Model "${m}" is not available to this key. Set OPENAI_MODEL to a model your account can use.` };
      if (!r.ok) return { ok: false, message: `OpenAI returned status ${r.status}.` };
    }
    return { ok: true, message: `Connected to OpenAI · ${models.join(", ")}` };
  } catch {
    return { ok: false, message: "Could not reach OpenAI from the server." };
  } finally {
    clearTimeout(timer);
  }
}
