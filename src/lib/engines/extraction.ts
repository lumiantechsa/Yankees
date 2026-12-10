// Fields that can be extracted from a customer message. Extraction itself is
// performed by OpenAI on the server (see /api/ai/extract and src/lib/ai/actions.ts).
import type { Enquiry } from "@/lib/types";

export type Extracted = Partial<
  Pick<Enquiry, "address" | "suburb" | "budgetMin" | "budgetMax" | "startDate" | "completionTimeline" | "ownership" | "photos" | "plans" | "structural" | "propertyType" | "scope">
>;
