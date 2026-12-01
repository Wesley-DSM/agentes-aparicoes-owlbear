import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("initiative characters scroll separately from a persistent round controller", () => {
  const html = read("../index.html");
  const css = read("../src/style.css");
  assert.match(html, /class="initiative-scroll-area"[\s\S]*?id="initiative-list"[\s\S]*?id="initiative-empty"/);
  assert.match(html, /class="initiative-footer"[\s\S]*?id="round-button"[\s\S]*?id="round-actions"/);
  assert.match(css, /\.initiative-scroll-area\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /\.initiative-footer\s*\{[^}]*flex:\s*0 0 auto/s);
  assert.match(css, /#initiative-view:not\(\[hidden\]\)\s*\{[^}]*overflow:\s*hidden/s);
});

test("routine footer notices are visually hidden without removing live announcements", () => {
  const html = read("../index.html");
  const css = read("../src/style.css");
  assert.match(html, /id="initiative-notice"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(css, /\.notice\[data-type="info"\][\s\S]*?clip:\s*rect\(0, 0, 0, 0\)/);
  assert.match(css, /\.notice\[data-type="error"\]\s*\{[^}]*background:/s);
});

test("buttons and interface cards use borderless styling", () => {
  const css = read("../src/style.css");
  assert.match(css, /button\s*\{\s*border:\s*0 !important/s);
  for (const selector of [".panel", ".initiative-entry", ".initiative-empty", ".roll-history-entry", ".inventory-entry"]) {
    assert.ok(css.includes(selector), `Expected borderless styling for ${selector}`);
  }
  assert.match(css, /\.panel,[\s\S]*?\.inventory-entry,[\s\S]*?\{\s*border:\s*0 !important/s);
});
