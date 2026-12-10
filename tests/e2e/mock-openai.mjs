// Test-only stand-in for the OpenAI Responses API, used by the Playwright suite so
// end-to-end tests exercise the real server route without network access or cost.
// It is never used by the application itself. Start: node tests/e2e/mock-openai.mjs [port]
import http from "node:http";

const PORT = Number(process.argv[2] ?? 3299);
export const MOCK_KEY = "e2e-test-key";
const calls = [];

const pick = (re, text) => [...text.matchAll(re)].map((m) => m[1]);

function respond(name, input) {
  switch (name) {
    case "enquiry_qualification": {
      const complete = !/"budgetMin": null/.test(input);
      const keys = ["service", "location", "serviceArea", "budget", "propertyType", "scope", "startDate", "timeline", "readiness", "authority", "media", "siteAssessment", "department"];
      const deps = pick(/"id": ?"(dep-[^"]+)"/g, input);
      const pms = pick(/"id": ?"(emp-[^"]+)"/g, input);
      return {
        criteria: keys.map((key) => ({ key, state: complete ? (key === "siteAssessment" ? "concern" : "met") : ["service", "department", "scope"].includes(key) ? "partial" : "missing", detail: complete ? `Mock: ${key} confirmed.` : `Mock: ${key} not provided.` })),
        summary: complete ? "Kitchen renovation in Bloubergstrand with a possible wall removal; budget and start date confirmed." : "Customer requests a renovation; key details are missing.",
        provided: complete ? ["Budget", "Address", "Start date"] : ["Service"],
        missing: complete ? [] : ["Customer budget", "Project location", "Expected start date", "Ownership / authority", "Photographs & plans"],
        concerns: complete ? ["Wall may be load-bearing — structural assessment required."] : [],
        outsideServiceArea: false,
        budgetSeverelyBelowGuideline: false,
        structuralAssessmentRequired: complete,
        recommendedDepartmentId: deps.includes("dep-res") ? "dep-res" : deps[0],
        supportingDepartmentId: deps.includes("dep-arc") ? "dep-arc" : null,
        allocationReasons: ["Mock: kitchen work is delivered by Residential Renovations.", "Mock: wall removal needs Architectural support."],
        recommendedPmId: pms.includes("emp-pm-daniel") ? "emp-pm-daniel" : (pms[0] ?? null),
        pmReasons: ["Mock: leads residential kitchens with capacity available."],
        recommendedAction: complete ? "Approve qualification and book a site visit with a structural check." : "Request the missing information.",
        explanation: "Mock explanation.",
        draftMessage: complete ? "Dear Sarah,\n\nThank you — we have what we need.\n\nKind regards" : "Dear Sarah,\n\nCould you please confirm your budget, address, start date and ownership?\n\nKind regards",
      };
    }
    case "reply_extraction":
      return { address: "14 Sandpiper Crescent", suburb: "Bloubergstrand", propertyType: "House", budgetMin: 180000, budgetMax: 250000, scope: "Kitchen renovation with wall removal", startDate: "February 2027", completionTimeline: null, ownership: "Confirmed", photos: "Yes", plans: "No", structural: "Unknown", extracted: ["Budget: R 180,000 – R 250,000", "Address: 14 Sandpiper Crescent, Bloubergstrand", "Start: February 2027", "Ownership: Confirmed", "Photographs: Yes"] };
    case "customer_message":
      return { subject: "Your enquiry", body: "Dear customer,\n\nMock AI message.\n\nKind regards" };
    case "quotation_draft": {
      const ids = pick(/"id": ?"(cat-[^"]+)"/g, input).slice(0, 10);
      return { title: "Kitchen renovation", lines: ids.map((id, i) => ({ catalogueId: id, quantity: i + 2, reason: "Mock" })), customLines: [{ description: "Specialist item", category: "Custom", unit: "item", quantity: 1, unitPrice: 5000, unitCost: 3500, reason: "Mock" }], notes: "Mock assumptions and exclusions.", summary: "Mock summary for staff." };
    }
    case "assistant_answer":
      return { answer: "Mock answer: Sarah Mitchell's kitchen enquiry is the newest lead.", links: [{ type: "enquiry", id: "enq-sarah", label: "Sarah Mitchell — Kitchen Renovation", meta: "New" }, { type: "enquiry", id: "does-not-exist", label: "Invalid", meta: "" }], basis: "open enquiries", followUps: ["Who should handle it?"] };
    case "receptionist_turn": {
      const n = pick(/"speaker": "(AI|Caller)"/g, input).length;
      return n === 0 ? { reply: "Good day, Yankees Projects. How can I help?", endCall: false } : n >= 5 ? { reply: "Thank you, a project manager will call you. Goodbye!", endCall: true } : { reply: "Thank you. Could you tell me more?", endCall: false };
    }
    case "caller_turn":
      return { line: "I'd like my bathroom renovated in Tokai.", hangUp: false };
    case "call_summary":
      return { callerName: "Liesl Botha", service: "Bathroom Renovation", suburb: "Tokai", outcome: "Enquiry created", summary: "Mock call summary.", recommendedAction: "Run qualification.", captured: [{ label: "Suburb", value: "Tokai" }], enquiry: { message: "I would like my bathroom renovated.", customerType: "Residential", email: null, propertyType: "House", budgetMin: 90000, budgetMax: 120000, startDate: "March 2027", ownership: "Confirmed", photos: "Yes" } };
    case "visit_findings":
      return { findings: "Mock findings: wall appears load-bearing; engineer required.", recommendedOutcome: "Proceed to quotation", followUps: ["Book structural engineer"] };
    default:
      return null;
  }
}

http
  .createServer((req, res) => {
    const send = (status, obj) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    if (req.method === "GET" && req.url === "/__calls") return send(200, calls);
    if (req.headers.authorization !== `Bearer ${MOCK_KEY}`) return send(401, { error: { message: "Invalid key" } });
    if (req.method === "GET" && req.url?.startsWith("/v1/models/")) return send(200, { id: decodeURIComponent(req.url.slice(11)), object: "model" });
    if (req.method !== "POST" || req.url !== "/v1/responses") return send(404, { error: { message: "Not found" } });
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = JSON.parse(raw);
      const name = body?.text?.format?.name;
      calls.push({ name, model: body.model, strict: body?.text?.format?.strict });
      const out = respond(name, String(body.input ?? ""));
      if (!out) return send(400, { error: { message: `Unknown schema ${name}` } });
      setTimeout(() => send(200, { model: body.model, status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(out) }] }] }), 150);
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`mock OpenAI listening on ${PORT}`));
