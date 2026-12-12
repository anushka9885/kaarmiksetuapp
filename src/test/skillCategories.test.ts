import { describe, it, expect } from "vitest";
import {
  DEFAULT_SKILL_CATEGORIES,
  getCombinedSkillOptions,
  mergeCustomSkills,
} from "@/lib/skillCategories";

describe("Worker custom skill helpers", () => {
  it("adds a single manual custom skill", () => {
    const res = mergeCustomSkills(["Plumber"], "Welder");
    expect(res.error).toBeUndefined();
    expect(res.addedCount).toBe(1);
    expect(res.nextSkills).toEqual(["Plumber", "Welder"]);
  });

  it("supports comma-separated manual skills and deduplicates case-insensitively", () => {
    const res = mergeCustomSkills(["Plumber"], "plumber, Gardener, Solar Installer, gardener");
    expect(res.error).toBeUndefined();
    expect(res.addedCount).toBe(2);
    expect(res.nextSkills).toEqual(["Plumber", "Gardener", "Solar Installer"]);
  });

  it("canonicalizes matching predefined skills", () => {
    const res = mergeCustomSkills([], "ac repair, electrician", DEFAULT_SKILL_CATEGORIES);
    expect(res.nextSkills).toEqual(["AC Repair", "Electrician"]);
  });

  it("enforces max 40 characters per skill", () => {
    const tooLong = "A".repeat(41);
    const res = mergeCustomSkills(["Plumber"], tooLong);
    expect(res.error).toBeTruthy();
    expect(res.nextSkills).toEqual(["Plumber"]);
  });

  it("merges base options and custom worker skills without duplicates", () => {
    const combined = getCombinedSkillOptions(DEFAULT_SKILL_CATEGORIES, [
      "electrician",
      "Welder",
      "Gardener",
    ]);
    expect(combined).toContain("Welder");
    expect(combined).toContain("Gardener");
    expect(combined.filter((s) => s.toLowerCase() === "electrician")).toHaveLength(1);
  });
});
