// Hand-curated files in public/ are JSONC (JSON with // comments), so they can carry a header.

// Strip // comments that sit outside strings, so URLs like https:// survive.
export function stripJsonc(text: string): string {
  return text.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*/g, (_, str: string | undefined) => str ?? '');
}
