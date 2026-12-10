"use client";
// Browser-side helpers for the AI endpoints. The browser never sees the OpenAI key:
// it posts task data to /api/ai/{task}; the server calls OpenAI and returns JSON.
import { useEffect, useState } from "react";
import type { AIResponse, AITask } from "./types";

export class AIRequestError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function callAI<T>(task: AITask, payload: Record<string, unknown>, signal?: AbortSignal): Promise<AIResponse<T>> {
  let res: Response;
  try {
    res = await fetch(`/api/ai/${task}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new AIRequestError("Could not reach the server. Check your connection and try again.", "network", 0);
  }
  let json: { data?: T; model?: string; error?: { code?: string; message?: string } } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res.ok || !json?.data) {
    throw new AIRequestError(json?.error?.message ?? `AI request failed (${res.status}).`, json?.error?.code ?? "error", res.status);
  }
  if (json.model) rememberModel(json.model);
  return { data: json.data, model: json.model ?? "" };
}

// ── Status ──────────────────────────────────────────────────────────
export interface AIStatus {
  configured: boolean;
  model: string;
  fastModel: string;
  provider: string;
}

let statusPromise: Promise<AIStatus | null> | null = null;
let lastModel: string | null = null;
const listeners = new Set<() => void>();

function rememberModel(m: string) {
  if (m === lastModel) return;
  lastModel = m;
  listeners.forEach((l) => l());
}

export function fetchAIStatus(force = false): Promise<AIStatus | null> {
  if (!statusPromise || force) {
    statusPromise = fetch("/api/ai/status", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<AIStatus>) : null))
      .catch(() => null);
  }
  return statusPromise;
}

export async function checkAIConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    const r = await fetch("/api/ai/status?check=1", { cache: "no-store" });
    const j = (await r.json()) as AIStatus & { check?: { ok: boolean; message: string } };
    statusPromise = Promise.resolve(j);
    listeners.forEach((l) => l());
    return j.check ?? { ok: false, message: "No result." };
  } catch {
    return { ok: false, message: "Could not reach the server." };
  }
}

/** Whether OpenAI is configured on the server, and the model in use. */
export function useAIStatus() {
  const [status, setStatus] = useState<AIStatus | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const load = () => fetchAIStatus().then((s) => live && setStatus(s));
    load();
    listeners.add(load);
    return () => {
      live = false;
      listeners.delete(load);
    };
  }, []);
  return { loading: status === undefined, configured: Boolean(status?.configured), model: lastModel ?? status?.model ?? null, status };
}

/** A friendly message for an AI error, for toasts. */
export function aiErrorMessage(e: unknown): string {
  if (e instanceof AIRequestError) return e.message;
  if ((e as Error)?.name === "AbortError") return "Cancelled.";
  return "The AI request failed. Please try again.";
}
