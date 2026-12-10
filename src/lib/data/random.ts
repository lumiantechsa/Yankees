import type { EnquirySource, ServiceType } from "@/lib/types";
import type { NewEnquiryInput } from "@/lib/store";
import { SUBURBS } from "@/lib/data/reference";

const NAMES = ["Hannah Swanepoel", "Yusuf Ebrahim", "Grace Mokoena", "Pieter-Jan Louw", "Amahle Cele", "Robyn Fischer", "Keegan Arendse", "Lindy Pretorius"];
const SAMPLES: [ServiceType, string][] = [
  ["Bathroom Renovation", "Hi, we'd like to renovate our guest bathroom — new shower, vanity and tiles. Budget around R90,000. We own the house."],
  ["Waterproofing", "Our flat roof leaks when it rains heavily. Can you assist? We're in a townhouse complex."],
  ["Painting", "Looking for a quote to repaint the exterior of our double-storey house before summer."],
  ["Commercial Renovation", "We need our office reception area refurbished — new flooring, ceiling and lighting."],
  ["Flooring", "Want to replace tiles in the open-plan living area with vinyl plank flooring, roughly 70 m²."],
  ["Kitchen Renovation", "Kitchen cupboards are falling apart. Looking for new cabinets and quartz tops."],
];

export function randomEnquiryInput(): NewEnquiryInput {
  const i = Math.floor(Math.random() * SAMPLES.length);
  const [service, message] = SAMPLES[i];
  const name = NAMES[Math.floor(Math.random() * NAMES.length)];
  const [fn, ln] = name.toLowerCase().split(" ");
  const suburb = SUBURBS[Math.floor(Math.random() * SUBURBS.length)].name;
  const sources: EnquirySource[] = ["Website", "Email", "WhatsApp"];
  return {
    customer: { name, email: `${fn}.${ln}@example.com`, phone: `+27 82 555 0${Math.floor(300 + Math.random() * 600)}`, type: service === "Commercial Renovation" ? "Commercial" : "Residential" },
    source: sources[Math.floor(Math.random() * sources.length)],
    service,
    message,
    priority: "Medium",
    suburb,
  };
}
