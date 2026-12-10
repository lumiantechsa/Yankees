import { AI_TASKS, type AITask } from "@/lib/ai/types";
import { TASKS } from "@/lib/server/ai-tasks";
import { checkOrigin, rateLimit, readJSON } from "@/lib/server/guard";
import { AIError, generateJSON } from "@/lib/server/openai";

export const runtime = "nodejs";
export const maxDuration = 120;

/** POST /api/ai/{task} — runs one AI task on the server with OpenAI and returns validated JSON. */
export async function POST(req: Request, { params }: { params: Promise<{ task: string }> }) {
  const { task } = await params;
  try {
    if (!(AI_TASKS as readonly string[]).includes(task)) throw new AIError(404, "unknown_task", "Unknown AI task.");
    checkOrigin(req);
    rateLimit(req);
    const payload = await readJSON(req);
    const def = TASKS[task as AITask];
    const result = await generateJSON({
      instructions: def.instructions(payload),
      input: def.input(payload),
      schemaName: def.schemaName,
      schema: def.schema(payload),
      fast: def.fast,
      maxOutputTokens: def.maxOutputTokens,
    });
    return Response.json({ data: result.data, model: result.model }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const err = e instanceof AIError ? e : new AIError(500, "server_error", "The AI request failed unexpectedly.");
    if (!(e instanceof AIError)) console.error(`[ai:${task}]`, e);
    return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status, headers: { "Cache-Control": "no-store" } });
  }
}
