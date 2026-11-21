/**
 * Turns stored instructions into cookable steps.
 * One step per line is the primary format; numbered lists that were typed
 * into a single line ("1. Chop... 2. Stir...") are split apart as well.
 */
export function splitInstructions(instructions: string): string[] {
  const trimmed = instructions.trim();
  if (!trimmed) return [];

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    return lines.map(stripStepPrefix).filter(Boolean);
  }

  const numbered = trimmed.split(/\s+(?=\d+[.)]\s+\S)/);
  if (numbered.length > 1) {
    return numbered.map(stripStepPrefix).filter(Boolean);
  }

  return [trimmed];
}

function stripStepPrefix(step: string): string {
  return step.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim();
}
