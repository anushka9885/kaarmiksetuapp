import {
  Briefcase,
  Car,
  Cog,
  Droplets,
  Flame,
  GraduationCap,
  Hammer,
  HardHat,
  Package,
  Paintbrush,
  Scissors,
  Shield,
  Snowflake,
  Sparkles,
  Sprout,
  Utensils,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

const EXACT_SYMBOL_MAP: Record<string, LucideIcon> = {
  plumber: Droplets,
  electrician: Zap,
  carpenter: Hammer,
  cleaner: Sparkles,
  painter: Paintbrush,
  mason: HardHat,
  "ac repair": Snowflake,
  mechanic: Cog,
  welder: Flame,
  gardener: Sprout,
  driver: Car,
  cook: Utensils,
  chef: Utensils,
  tailor: Scissors,
  security: Shield,
  guard: Shield,
  tutor: GraduationCap,
  teacher: GraduationCap,
  delivery: Package,
};

const KEYWORD_SYMBOL_MAP: Array<{ keywords: string[]; icon: LucideIcon }> = [
  { keywords: ["plumb", "pipe", "water", "tap", "sanitary"], icon: Droplets },
  { keywords: ["electr", "wire", "wiring", "power", "solar", "inverter"], icon: Zap },
  { keywords: ["carpent", "wood", "furniture", "door", "cabinet"], icon: Hammer },
  { keywords: ["clean", "maid", "housekeep", "wash", "sanitiz", "sweep"], icon: Sparkles },
  { keywords: ["paint", "polish", "whitewash", "wall"], icon: Paintbrush },
  { keywords: ["mason", "brick", "tile", "cement", "construct", "build"], icon: HardHat },
  { keywords: ["ac", "cool", "fridge", "refrigerator", "hvac", "air"], icon: Snowflake },
  { keywords: ["mech", "bike", "auto", "engine", "repair", "motor"], icon: Cog },
  { keywords: ["weld", "fabricat", "iron", "steel", "metal", "grill"], icon: Flame },
  { keywords: ["garden", "lawn", "plant", "tree", "landscap"], icon: Sprout },
  { keywords: ["driv", "cab", "taxi", "chauffeur", "truck"], icon: Car },
  { keywords: ["cook", "chef", "kitchen", "cater", "food"], icon: Utensils },
  { keywords: ["tailor", "stitch", "sew", "cloth", "garment"], icon: Scissors },
  { keywords: ["guard", "watchman", "secur"], icon: Shield },
  { keywords: ["tutor", "teach", "coach"], icon: GraduationCap },
  { keywords: ["deliver", "courier", "pack", "shift", "mover"], icon: Package },
  { keywords: ["helper", "labor", "labour", "work", "assist"], icon: Briefcase },
];

export function getWorkSymbol(skill: string): LucideIcon {
  const normalized = skill.trim().toLowerCase();
  if (!normalized) return Wrench;

  if (EXACT_SYMBOL_MAP[normalized]) {
    return EXACT_SYMBOL_MAP[normalized];
  }

  for (const entry of KEYWORD_SYMBOL_MAP) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry.icon;
    }
  }

  return Wrench;
}

export function parseWorkSkills(skill?: string): string[] {
  if (!skill) return [];
  return skill
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function WorkSkillIcon({
  skill,
  className = "w-3.5 h-3.5 shrink-0",
}: {
  skill: string;
  className?: string;
}) {
  const Icon = getWorkSymbol(skill);
  return <Icon className={className} aria-hidden="true" />;
}
