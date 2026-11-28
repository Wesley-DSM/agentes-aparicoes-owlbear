import { ALL_SKILLS } from "./skills.js";

export const EQUIPMENT_CATEGORIES = Object.freeze(["weapon", "armor", "supply"]);

export function createDefaultEquipment() {
  return [
    {
      id: "default-punch", defaultEquipmentKey: "punch", category: "weapon", name: "Punho", spaces: 0,
      description: "Multiataque, Marcial · Empunhadura: 1 · Espaços: 0 · Engates: 0 · Discreta · Corporal: 1m · Aparar, Defletir.",
      skill: "armas-simples", damage: "Força", critical: "1",
      defletir: 0, aparar: 0, reactionActive: false,
    },
    {
      id: "default-no-armor", defaultEquipmentKey: "no-armor", category: "armor", armorKind: "armadura", name: "Sem Armadura", spaces: 0,
      description: "Evasão: 4 + Agilidade · Proteção: Fortitude · Espaços: 0 · Engates: 0.",
      evasionBase: 4, protectionBase: 0, evasionBonus: 0, protectionBonus: 0, activeEvasion: 1, activeProtection: 0, equipped: true,
    },
  ];
}

export function normalizeEquipment(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => item && typeof item === "object").map((item) => {
    const category = EQUIPMENT_CATEGORIES.includes(item.category) ? item.category : "supply";
    const defaultSpaces = category === "supply" ? 1 : 0;
    const armorKind = item.armorKind === "escudo" ? "escudo" : "armadura";
    const hasBaseValues = item.evasionBase !== undefined || item.protectionBase !== undefined;
    const legacyEvasion = signedInteger(item.evasionBonus);
    const legacyProtection = signedInteger(item.protectionBonus);
    const normalized = {
      id: typeof item.id === "string" && item.id ? item.id : `item-${Math.random().toString(36).slice(2, 10)}`,
      defaultEquipmentKey: ["punch", "no-armor"].includes(item.defaultEquipmentKey) ? item.defaultEquipmentKey : "",
      category,
      name: String(item.name ?? "").slice(0, 140),
      spaces: Math.max(0, Math.min(9999, Number.parseInt(item.spaces, 10) || (item.spaces === 0 || item.spaces === "0" ? 0 : defaultSpaces))),
      description: String(item.description ?? "").slice(0, 4000),
      uses: item.uses === "" || item.uses === null || item.uses === undefined ? "" : String(Math.max(0, Math.min(9999, Number.parseInt(item.uses, 10) || 0))),
      usesEnabled: item.usesEnabled === undefined ? (item.uses !== "" && item.uses !== null && item.uses !== undefined) : Boolean(item.usesEnabled),
      // Legacy weapons did not store an equipped flag, so keep them equipped by default.
      equipped: item.equipped === undefined ? category !== "armor" : Boolean(item.equipped),
      skill: item.skill === "armas-de-fogo" ? "armas-de-fogo" : "armas-simples",
      damage: String(item.damage ?? "").slice(0, 100),
      critical: String(item.critical ?? "").slice(0, 30),
      armorKind,
      evasionBase: hasBaseValues ? String(item.evasionBase ?? "").slice(0, 100) : String(item.defaultEquipmentKey === "no-armor" ? 4 : 4 + legacyEvasion),
      protectionBase: hasBaseValues ? String(item.protectionBase ?? "").slice(0, 100) : String(item.defaultEquipmentKey === "no-armor" ? 0 : legacyProtection),
      evasionBonus: legacyEvasion,
      protectionBonus: legacyProtection,
      activeEvasion: signedInteger(item.activeEvasion),
      activeProtection: signedInteger(item.activeProtection),
      defletir: signedInteger(item.defletir ?? item.reactionEvasion),
      aparar: signedInteger(item.aparar ?? item.reactionProtection),
      reactionActive: Boolean(item.reactionActive),
    };
    if (category === "supply") normalized.equipped = true;
    if (category !== "weapon") normalized.reactionActive = false;
    if (category !== "supply") { normalized.uses = ""; normalized.usesEnabled = false; }
    if (!normalized.usesEnabled) normalized.uses = "";
    if (!normalized.defaultEquipmentKey && normalized.name.trim().toLowerCase() === "punho" && category === "weapon") normalized.defaultEquipmentKey = "punch";
    if (!normalized.defaultEquipmentKey && normalized.name.trim().toLowerCase() === "sem armadura" && category === "armor") normalized.defaultEquipmentKey = "no-armor";
    return normalized;
  });
}

function signedInteger(value) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? Math.max(-999, Math.min(999, number)) : 0;
}

export function initializeEquipment(items, initialized = false) {
  const normalized = normalizeEquipment(items);
  if (initialized) return { inventory: normalized, initialized: true };
  const defaults = createDefaultEquipment();
  for (const item of defaults) {
    if (!normalized.some((existing) => existing.defaultEquipmentKey === item.defaultEquipmentKey)) normalized.unshift(item);
  }
  return { inventory: normalized, initialized: true };
}

export function getSkillRank(skills, id) {
  const skill = Array.isArray(skills) ? skills.find((entry) => entry?.id === id) : null;
  const value = Number.parseInt(skill?.rank, 10);
  return Number.isFinite(value) ? Math.max(1, Math.min(5, value)) : 1;
}

function normalizeFormulaText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

function formulaUsesSkill(value) {
  const normalized = normalizeFormulaText(value);
  return ALL_SKILLS.some((skill) => [skill.name, skill.id].some((name) => {
    const key = normalizeFormulaText(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${key}(?=$|[^a-z0-9])`).test(normalized);
  }));
}

function evaluateDefenseFormula(value, skills, fallback = 0) {
  const original = String(value ?? "").trim();
  if (!original) return fallback;
  let expression = normalizeFormulaText(original);
  for (const skill of ALL_SKILLS) {
    const rank = getSkillRank(skills, skill.id);
    for (const name of [skill.name, skill.id]) {
      const key = normalizeFormulaText(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      expression = expression.replace(new RegExp(`(^|[^a-z0-9])${key}(?=$|[^a-z0-9])`, "g"), (_match, prefix) => `${prefix}${rank}`);
    }
  }
  expression = expression.replace(/\s+/g, "");
  if (!/^[+-]?\d+(?:\.\d+)?(?:[+-]\d+(?:\.\d+)?)*$/.test(expression)) return fallback;
  const terms = expression.match(/[+-]?\d+(?:\.\d+)?/g) ?? [];
  const result = terms.reduce((sum, term) => sum + Number(term), 0);
  return Number.isFinite(result) ? Math.round(result) : fallback;
}

export function calculateDefenses({
  skills = [], inventory = [], defenseActive = false, defletirActive = false, apararActive = false,
} = {}) {
  const items = Array.isArray(inventory) ? inventory : [];
  const equippedArmor = items.filter((item) => item?.category === "armor" && item.equipped && item.armorKind !== "escudo");
  const equippedShields = items.filter((item) => item?.category === "armor" && item.equipped && item.armorKind === "escudo");
  // Defletir/Aparar are global reaction choices. Their values are gathered only
  // from currently equipped weapons, armor, and shields when the matching action is active.
  const equippedDefensiveItems = items.filter((item) => item?.equipped && (item.category === "weapon" || item.category === "armor"));
  const selectedArmor = equippedArmor[equippedArmor.length - 1];
  const evasionFormula = selectedArmor?.evasionBase ?? (selectedArmor ? 4 + signedInteger(selectedArmor.evasionBonus) : "4");
  const protectionFormula = selectedArmor?.protectionBase ?? (selectedArmor ? signedInteger(selectedArmor.protectionBonus) : "0");
  const armorBaseEvasion = evaluateDefenseFormula(evasionFormula, skills, 4);
  const armorBaseProtection = evaluateDefenseFormula(protectionFormula, skills, 0);
  const evasionIncludesAgility = Boolean(selectedArmor) && formulaUsesSkill(evasionFormula);
  const protectionIncludesFortitude = Boolean(selectedArmor) && formulaUsesSkill(protectionFormula);
  const shieldEvasion = equippedShields.reduce((sum, item) => sum + signedInteger(item.evasionBonus), 0);
  const shieldProtection = equippedShields.reduce((sum, item) => sum + signedInteger(item.protectionBonus), 0);
  const activeEvasion = defenseActive
    ? equippedArmor.concat(equippedShields).reduce((sum, item) => sum + signedInteger(item.activeEvasion), 0)
    : 0;
  const activeProtection = defenseActive
    ? equippedArmor.concat(equippedShields).reduce((sum, item) => sum + signedInteger(item.activeProtection), 0)
    : 0;
  const defletirBonus = defletirActive
    ? equippedDefensiveItems.reduce((sum, item) => sum + signedInteger(item.defletir ?? item.reactionEvasion), 0)
    : 0;
  const apararBonus = apararActive
    ? equippedDefensiveItems.reduce((sum, item) => sum + signedInteger(item.aparar ?? item.reactionProtection), 0)
    : 0;
  const evasion = armorBaseEvasion + (evasionIncludesAgility ? 0 : getSkillRank(skills, "agilidade")) + shieldEvasion + activeEvasion + defletirBonus;
  const protection = armorBaseProtection + (protectionIncludesFortitude ? 0 : getSkillRank(skills, "fortitude")) + shieldProtection + activeProtection + apararBonus;
  const conviction = getSkillRank(skills, "vontade");
  return { evasion, protection, conviction };
}

export function evaluateSkillTest(dice, dt) {
  const values = (Array.isArray(dice) ? dice : []).map((die) => Number(die)).filter((die) => Number.isInteger(die) && die >= 1 && die <= 10);
  if (!values.length) throw new Error("A rolagem precisa ter ao menos um dado válido.");
  const target = Number(dt);
  if (!Number.isInteger(target) || target < 0 || target > 9999) throw new Error("Informe uma DT válida.");
  const sorted = [...values].sort((a, b) => b - a);
  const highest = sorted[0];
  const criticals = sorted.filter((die, index) => die === 10 || (index > 0 && die >= target)).length;
  const result = highest + criticals;
  return { dice: sorted, highest, criticals, result, success: result >= target, dt: target };
}

/** Build an auditable, ordered breakdown of an already-rolled weapon damage formula. */
export function getDamageCalculationParts(expression, strength, criticals, criticalBonus, damageRolls = []) {
  const source = String(expression ?? "").trim();
  if (!source) return [];
  const matcher = /([+-]?)\s*(Força|\d*d\d+|\d+)/gi;
  const terms = [];
  let match;
  let cursor = 0;
  while ((match = matcher.exec(source)) !== null) {
    if (source.slice(cursor, match.index).trim()) return [];
    terms.push({ sign: match[1] === "-" ? -1 : 1, raw: match[2] });
    cursor = matcher.lastIndex;
  }
  if (!terms.length || source.slice(cursor).trim()) return [];

  const parts = [];
  let rollIndex = 0;
  const strengthValue = Math.max(1, Number.parseInt(strength, 10) || 1);
  for (const term of terms) {
    if (/^força$/i.test(term.raw)) {
      parts.push({ label: "Força", value: strengthValue, sign: term.sign });
      continue;
    }
    const dice = term.raw.match(/^(\d*)d(\d+)$/i);
    if (dice) {
      const count = Number.parseInt(dice[1] || "1", 10);
      const sides = Number.parseInt(dice[2], 10);
      if (count < 1 || count > 20 || sides < 2 || sides > 1000) return [];
      for (let index = 0; index < count; index += 1) {
        const rolled = Number(damageRolls?.[rollIndex]);
        rollIndex += 1;
        if (!Number.isInteger(rolled) || rolled < 1 || rolled > sides) return [];
        parts.push({ label: "Dano Base", value: rolled, sign: term.sign, die: `${rolled}/${sides}` });
      }
      continue;
    }
    const numeric = Number.parseInt(term.raw, 10);
    if (!Number.isFinite(numeric)) return [];
    parts.push({ label: "Dano Base", value: Math.abs(numeric), sign: term.sign * (numeric < 0 ? -1 : 1) });
  }

  const criticalCount = Math.max(0, Math.min(99, Number.parseInt(criticals, 10) || 0));
  const criticalValue = Math.max(0, Math.min(99, Number.parseInt(criticalBonus, 10) || 0));
  for (let index = 0; index < criticalCount; index += 1) {
    if (criticalValue > 0) parts.push({ label: "Crítico", value: criticalValue, sign: 1 });
  }
  return parts;
}

export function rollDamageExpression(expression, strength, criticals, criticalBonus, randomDie = (sides) => Math.floor(Math.random() * sides) + 1) {
  const source = String(expression ?? "").trim();
  if (!source) throw new Error("Preencha o dano da arma.");
  const expanded = source.replace(/força/gi, String(Math.max(1, Number.parseInt(strength, 10) || 1)));
  const terms = expanded.match(/[+-]?\s*(?:\d*d\d+|\d+)/gi);
  if (!terms || terms.join("").replace(/\s/g, "").length !== expanded.replace(/\s/g, "").length) {
    const numeric = Number(expanded);
    if (Number.isFinite(numeric)) return { base: numeric, criticalBonus: Number(criticalBonus) || 0, criticals, total: numeric + (Number(criticalBonus) || 0) * criticals, rolls: [] };
    throw new Error("Use um dano numérico, Força ou uma expressão como 1d6+2.");
  }
  let base = 0;
  const rolls = [];
  for (const term of terms) {
    const sign = term.trim().startsWith("-") ? -1 : 1;
    const atom = term.replace(/[+-]/g, "").trim();
    const dice = atom.match(/^(\d*)d(\d+)$/i);
    if (dice) {
      const count = Number.parseInt(dice[1] || "1", 10);
      const sides = Number.parseInt(dice[2], 10);
      if (count < 1 || count > 20 || sides < 2 || sides > 1000) throw new Error("Expressão de dano fora do limite permitido.");
      for (let index = 0; index < count; index += 1) {
        const value = randomDie(sides);
        rolls.push(value);
        base += sign * value;
      }
    } else {
      base += sign * Number.parseInt(atom, 10);
    }
  }
  const bonus = (Number.parseInt(criticalBonus, 10) || 0) * criticals;
  return { base, criticalBonus: Number.parseInt(criticalBonus, 10) || 0, criticals, total: Math.max(0, base + bonus), rolls };
}
