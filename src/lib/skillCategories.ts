import { useEffect, useState } from "react";

export const DEFAULT_SKILL_CATEGORIES = [
  "Plumber", "Electrician", "Carpenter", "Cleaner",
  "Painter", "Mason", "AC Repair", "Mechanic",
];

const KEY = "ks.admin.categories";
const EVENT = "ks:categories-updated";

function read(): string[] {
  try {
    const v = localStorage.getItem(KEY);
    if (!v) return DEFAULT_SKILL_CATEGORIES;
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_SKILL_CATEGORIES;
  } catch {
    return DEFAULT_SKILL_CATEGORIES;
  }
}

export function saveSkillCategories(next: string[]) {
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function useSkillCategories(): string[] {
  const [cats, setCats] = useState<string[]>(read);
  useEffect(() => {
    const handler = () => setCats(read());
    window.addEventListener(EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return cats;
}

export function mergeCustomSkills(
  existingSkills: string[],
  rawInput: string,
  knownSkills: string[] = DEFAULT_SKILL_CATEGORIES
): { nextSkills: string[]; addedCount: number; error?: string } {
  const tokens = rawInput
    .split(",")
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean);

  if (tokens.length === 0) {
    return { nextSkills: existingSkills, addedCount: 0 };
  }

  const next = [...existingSkills];
  const existingLower = new Set(existingSkills.map((s) => s.toLowerCase()));
  const knownByLower = new Map(knownSkills.map((s) => [s.toLowerCase(), s]));
  let addedCount = 0;

  for (const token of tokens) {
    if (token.length > 40) {
      return {
        nextSkills: existingSkills,
        addedCount: 0,
        error: "Each skill name must be 40 characters or less.",
      };
    }
    const lower = token.toLowerCase();
    const canonical = knownByLower.get(lower) || token;
    if (!existingLower.has(lower)) {
      const candidateJoined = [...next, canonical].join(", ");
      if (candidateJoined.length > 200) {
        return {
          nextSkills: next,
          addedCount,
          error: "Total skills length cannot exceed 200 characters.",
        };
      }
      next.push(canonical);
      existingLower.add(lower);
      addedCount++;
    }
  }

  return { nextSkills: next, addedCount };
}

export function getCombinedSkillOptions(
  baseSkills: string[],
  selectedSkills: string[]
): string[] {
  const seen = new Set(baseSkills.map((s) => s.toLowerCase()));
  const combined = [...baseSkills];
  for (const skill of selectedSkills) {
    const trimmed = skill.trim();
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      combined.push(trimmed);
    }
  }
  return combined;
}
