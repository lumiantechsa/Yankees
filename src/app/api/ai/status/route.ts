import { checkOrigin, rateLimit } from "@/lib/server/guard";
import { AIError, aiConfig, checkConnection } from "@/lib/server/openai";

export const runtime = "nodejs";

/**
 * GET /api/ai/status — whether OpenAI is configured and which models are used.
 * GET /api/ai/status?check=1 — also verifies the key and model with OpenAI.
 * Never returns the API key.
 */
export async function GET(req: Request) {
  const cfg = aiConfig();
  const body: Record<string, unknown> = { configured: cfg.configured, model: cfg.model, fastModel: cfg.fastModel, provider: "OpenAI" };
  if (new URL(req.url).searchParams.get("check")) {
    try {
      checkOrigin(req);
      rateLimit(req);
      body.check = await checkConnection();
    } catch (e) {
      body.check = { ok: false, message: e instanceof AIError ? e.message : "Check failed." };
    }
  }
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
