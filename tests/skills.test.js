import test from "node:test";
import assert from "node:assert/strict";
import { ALL_SKILLS, INITIATIVE_SKILLS, SKILL_GROUPS } from "../src/skills.js";

test("the ficha and initiative share the same 22 skills", () => {
  assert.equal(ALL_SKILLS.length, 22);
  assert.equal(INITIATIVE_SKILLS.length, 22);
  assert.equal(new Set(ALL_SKILLS.map((skill) => skill.id)).size, 22);
  assert.deepEqual(
    INITIATIVE_SKILLS,
    ALL_SKILLS.map(({ id, name }) => ({ id, name })),
  );
  assert.equal(SKILL_GROUPS.flatMap((group) => group.skills).length, 22);
});

