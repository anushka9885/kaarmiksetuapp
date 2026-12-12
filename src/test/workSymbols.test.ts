import { describe, expect, it } from "vitest";
import {
  Cog,
  Droplets,
  Flame,
  Hammer,
  HardHat,
  Paintbrush,
  Snowflake,
  Sparkles,
  Sprout,
  Wrench,
  Zap,
} from "lucide-react";
import { getWorkSymbol, parseWorkSkills } from "@/lib/workSymbols";

describe("workSymbols", () => {
  it("maps each default work skill to a distinct symbol icon", () => {
    expect(getWorkSymbol("Plumber")).toBe(Droplets);
    expect(getWorkSymbol("Electrician")).toBe(Zap);
    expect(getWorkSymbol("Carpenter")).toBe(Hammer);
    expect(getWorkSymbol("Cleaner")).toBe(Sparkles);
    expect(getWorkSymbol("Painter")).toBe(Paintbrush);
    expect(getWorkSymbol("Mason")).toBe(HardHat);
    expect(getWorkSymbol("AC Repair")).toBe(Snowflake);
    expect(getWorkSymbol("Mechanic")).toBe(Cog);
  });

  it("matches custom skills by keyword case-insensitively and falls back to Wrench", () => {
    expect(getWorkSymbol("welder")).toBe(Flame);
    expect(getWorkSymbol("Garden Maintenance")).toBe(Sprout);
    expect(getWorkSymbol("CCTV Installer")).toBe(Wrench);
  });

  it("parses comma-separated work skills cleanly", () => {
    expect(parseWorkSkills("Plumber, Electrician, Welder")).toEqual([
      "Plumber",
      "Electrician",
      "Welder",
    ]);
    expect(parseWorkSkills("")).toEqual([]);
  });
});
