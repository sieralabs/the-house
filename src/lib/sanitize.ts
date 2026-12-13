const BLOCKED_DISPLAY_WORDS = [
  /nigg(?:a|er|uh|az)s?/gi,
  /fagg?(?:ot|it)s?/gi,
  /\bkikes?\b/gi,
  /\bchinks?\b/gi,
  /\bspics?\b/gi,
  /\bjewdolphs?\b/gi,
];

/**
 * Masks abusive slur tokens strictly at presentation boundaries without altering
 * canonical snapshot identifiers, mints, or analytics calculations.
 */
export function sanitizeDisplayText(value: string | null | undefined, fallback = "Unlabelled"): string {
  const raw = (value ?? "").trim();
  if (!raw) return fallback;
  let masked = raw;
  for (const pattern of BLOCKED_DISPLAY_WORDS) {
    masked = masked.replace(pattern, "[filtered]");
  }
  return masked;
}
