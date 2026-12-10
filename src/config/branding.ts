/**
 * Central branding configuration.
 *
 * NOTE: The Yankees Projects website (yankeesprojects.co.za) could not be reached
 * from the development environment, so the official logo and colour palette were
 * not available. The brand treatment below is a clearly TEMPORARY text-based
 * placeholder. Replace `logo.src` with the official asset (place it in
 * /public/brand/) and update the colour tokens to match the official palette.
 * All brand colours are consumed via CSS variables defined in globals.css,
 * which read from these values at runtime (see BrandStyle component).
 */
export const branding = {
  company: {
    name: "Yankees Projects",
    shortName: "Yankees",
    appName: "Operations Portal",
    tagline: "Construction · Renovation · Property Maintenance",
    location: "Cape Town, South Africa",
    website: "www.yankeesprojects.co.za",
  },
  logo: {
    /** Set to e.g. "/brand/yankees-logo.svg" once the official logo is supplied. */
    src: null as string | null,
    monogram: "YP",
    temporary: true,
  },
  colors: {
    /** Deep structural navy — primary chrome (sidebar, headings, primary buttons). */
    primary: "#14284B",
    primaryForeground: "#FFFFFF",
    /** Steel blue — interactive accents, links, focus rings. */
    accent: "#2C6CB0",
    /** Warm site amber — sparing highlight (active nav marker, key figures). */
    highlight: "#D4902F",
  },
  developer: {
    name: "Lumina Tech",
    poweredBy: "Powered by Lumina Tech",
    developedBy: "Developed by Lumina Tech",
    /** Lumina Tech premium white & gold — used only for developer attribution. */
    gold: "#B8963E",
    website: "luminatech.example",
    email: "hello@luminatech.example",
  },
} as const;

export type Branding = typeof branding;
