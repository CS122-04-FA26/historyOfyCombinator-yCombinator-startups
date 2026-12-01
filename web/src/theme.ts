// Print-ink palette, validated against the CSS paper background (#f2eadb).
import { OUTCOMES } from "./api";

export const VERMILION = "#e2541a";
const TEAL = "#0e8f80";
const PRUSSIAN = "#2867b2";
const OCHRE = "#b8860b";
const PLUM = "#8a5a9e";

// color follows the entity, so these never change with filters
const OUTCOME_COLORS = {
  Successful: VERMILION,
  Surviving: TEAL,
  Failed: PRUSSIAN,
};

export const OUTCOME_SERIES = OUTCOMES.map((key) => ({ key, label: key, color: OUTCOME_COLORS[key] }));

export const INDUSTRY_COLORS: Record<string, string> = {
  B2B: PRUSSIAN,
  Consumer: VERMILION,
  Healthcare: TEAL,
  Fintech: OCHRE,
  Other: PLUM,
};
