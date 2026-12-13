export const SUPPORT_EMAIL = "kaarmiksetu.support@gmail.com";

export function normalizeBrandText(text: string): string {
  if (!text) return text;
  return text
    .replace(/kaamsetu\.support@gmail\.com/gi, SUPPORT_EMAIL)
    .replace(/\bkaam\s*setu\b/gi, "KaarmikSetu");
}
