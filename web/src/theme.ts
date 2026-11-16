// Print-ink palette, validated (lightness, chroma, colorblind separation, contrast) with the
// dataviz skill's validate_palette.js against PAPER. Re-run it if any color here changes.
import type { IndustryGroup, Outcome } from "./data";

export const PAPER = "#f2eadb";
export const INK = "#1e1b16";
export const INK_2 = "#5a5246";

export const VERMILION = "#e2541a";
export const TEAL = "#0e8f80";
export const PRUSSIAN = "#2867b2";
export const OCHRE = "#b8860b";
export const PLUM = "#8a5a9e";

// color follows the entity, so these never change with filters
export const OUTCOME_COLORS: Record<Outcome, string> = {
  Successful: VERMILION,
  Surviving: TEAL,
  Failed: PRUSSIAN,
};

export const INDUSTRY_COLORS: Record<IndustryGroup, string> = {
  B2B: PRUSSIAN,
  Consumer: VERMILION,
  Healthcare: TEAL,
  Fintech: OCHRE,
  Other: PLUM,
};
