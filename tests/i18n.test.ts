import test from "node:test";
import assert from "node:assert/strict";
import {
  SKILL_TRANSLATIONS,
  TRANSLATIONS,
  translateKey,
  translateSkill,
} from "../src/lib/i18n";
import { DEFAULT_SKILL_CATEGORIES } from "../src/lib/skillCategories";

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const TELUGU_RE = /[\u0C00-\u0C7F]/;

test("every translation key provides non-empty English, Hindi, and Telugu values", () => {
  const keys = Object.keys(TRANSLATIONS);
  assert.ok(keys.length > 50, "Expected comprehensive translation dictionary");

  for (const key of keys) {
    const entry = TRANSLATIONS[key];
    assert.ok(entry.en.trim().length > 0, `Missing en translation for ${key}`);
    assert.ok(entry.hi.trim().length > 0, `Missing hi translation for ${key}`);
    assert.ok(entry.te.trim().length > 0, `Missing te translation for ${key}`);
    assert.match(entry.hi, DEVANAGARI_RE, `Hindi translation for ${key} should use Devanagari script`);
    assert.match(entry.te, TELUGU_RE, `Telugu translation for ${key} should use Telugu script`);
  }
});

test("translateKey resolves English, Hindi, and Telugu strictly by selected language", () => {
  assert.equal(translateKey("common.home", "en"), "Home");
  assert.equal(translateKey("common.home", "hi"), "होम");
  assert.equal(translateKey("common.home", "te"), "హోమ్");

  assert.equal(translateKey("dash.customerMessages", "en"), "Customer Messages");
  assert.equal(translateKey("dash.customerMessages", "hi"), "ग्राहक संदेश");
  assert.equal(translateKey("dash.customerMessages", "te"), "కస్టమర్ సందేశాలు");

  assert.equal(translateKey("dash.directCalls", "en"), "Direct Calls");
  assert.equal(translateKey("dash.directCalls", "hi"), "सीधी कॉल");
  assert.equal(translateKey("dash.directCalls", "te"), "నేరుగా కాల్స్");

  assert.equal(translateKey("status.available", "en"), "Available");
  assert.equal(translateKey("status.available", "hi"), "उपलब्ध");
  assert.equal(translateKey("status.available", "te"), "అందుబాటులో");

  assert.equal(translateKey("unknown.key", "te"), "unknown.key");
});

test("all default skill categories have English, Hindi, and Telugu translations", () => {
  for (const skill of DEFAULT_SKILL_CATEGORIES) {
    const key = skill.toLowerCase();
    assert.ok(SKILL_TRANSLATIONS[key], `Missing skill translation for ${skill}`);
    assert.equal(translateSkill(skill, "en"), SKILL_TRANSLATIONS[key].en);
    assert.match(translateSkill(skill, "hi"), DEVANAGARI_RE);
    assert.match(translateSkill(skill, "te"), TELUGU_RE);
  }
});

test("translateSkill handles casing/whitespace and preserves unknown custom skills", () => {
  assert.equal(translateSkill("  plumber ", "hi"), "प्लंबर");
  assert.equal(translateSkill("AC REPAIR", "te"), "ఏసీ రిపేర్");
  assert.equal(translateSkill("Solar Panel Setup", "hi"), "Solar Panel Setup");
});
