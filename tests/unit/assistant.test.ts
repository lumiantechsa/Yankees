import { describe, expect, it } from "vitest";
import { buildSeed } from "@/lib/data/seed";
import { answerQuestion, SUGGESTED_QUESTIONS } from "@/lib/engines/assistant";

const now = new Date("2026-12-10T09:00:00+02:00");
const state = buildSeed(now);

describe("business assistant (simulated)", () => {
  it("answers every suggested question from the dataset", () => {
    for (const q of SUGGESTED_QUESTIONS) {
      const a = answerQuestion(q, state, now);
      expect(a.text.length, q).toBeGreaterThan(20);
      expect(a.intent, q).not.toBe("help");
      expect(a.basis.length, q).toBeGreaterThan(0);
    }
  });

  it("finds a customer by name and links the record", () => {
    const a = answerQuestion("What is happening with Sarah Mitchell?", state, now);
    expect(a.text).toContain("Sarah");
    expect(a.links.some((l) => l.href.includes("enq-sarah") || l.href.includes("/customers/"))).toBe(true);
  });

  it("falls back to guidance for an unrelated question", () => {
    const a = answerQuestion("What is the weather on Mars?", state, now);
    expect(a.intent).toBe("help");
  });
});
