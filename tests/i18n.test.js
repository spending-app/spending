// Every piece of interface text must have a Chinese translation in web/i18n.js.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const I18N = require("../web/i18n.js");
const DEFAULT_RULES = require("../web/default-rules.js");

const html = fs.readFileSync(path.join(__dirname, "../web/index.html"), "utf8");
const zh = I18N.zh;
const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

test("i18n: every data-i18n id in index.html has a Chinese entry", () => {
  const ids = [...html.matchAll(/data-i18n(?:-title|-placeholder)?="([^"]+)"/g)].map(m => m[1]);
  assert.ok(ids.length > 40, "expected to find the page's data-i18n ids");
  assert.deepEqual(ids.filter(id => !(id in zh.ui)), []);
  const unused = Object.keys(zh.ui).filter(id => !ids.includes(id));
  assert.deepEqual(unused, [], "zh.ui entries no element uses");
});

test("i18n: every t(\"…\") string in index.html has a Chinese entry with the same {placeholders}", () => {
  const keys = new Set();
  for (const m of html.matchAll(/\bt\(([^;]*?)(?:,\s*\{|\)\s*[;,)}`+:?]|\)$)/gm))  // the text up to t(...)'s vars / end
    for (const s of m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${s[1]}"`));
  assert.ok(keys.size > 60, `expected to find the page's t() strings, found ${keys.size}`);
  assert.deepEqual([...keys].filter(k => !(k in zh.text)), []);
  for (const k of keys) assert.deepEqual(vars(zh.text[k]), vars(k), `placeholders differ for "${k}"`);
});

test("i18n: recurring cadence labels are translated", () => {
  for (const c of ["Weekly", "Every 2 weeks", "Monthly", "Every 3 months", "Yearly"]) {
    assert.ok(c in zh.text, c);
    assert.ok(fs.readFileSync(path.join(__dirname, "../web/engine.js"), "utf8").includes(`"${c}"`), `engine no longer uses "${c}"`);
  }
});

test("i18n: every default category has a Chinese name and description", () => {
  const cats = new Set([...DEFAULT_RULES.rules.map(r => r.category), ...Object.values(DEFAULT_RULES.category_aliases),
                        ...Object.keys(DEFAULT_RULES.category_info), "Uncategorized", "Income", "Transfers", "Ignored"]);
  assert.deepEqual([...cats].filter(c => !(c in zh.categories)), []);
  assert.deepEqual([...cats].filter(c => !(c in zh.categoryInfo)), []);
  const names = Object.values(zh.categories);
  assert.equal(new Set(names).size, names.length, "two categories share a Chinese name");
});

test("i18n: nothing in index.html declares its own t, which would hide the translation function", () => {
  // A local `const t = …` once made saving a merchant's category fail with "t is not a function".
  const decls = html.split("\n").map((l, i) => [i + 1, l.trim()]).filter(([, l]) => /\b(const|let|var|function)\s+t\b/.test(l));
  assert.equal(decls.length, 1, "only the translation function itself: " + JSON.stringify(decls));
  assert.match(decls[0][1], /^function t\(en,/);
});

test("help page: English and Chinese cover the same banks, with the app's security policy", () => {
  const help = fs.readFileSync(path.join(__dirname, "../web/help.html"), "utf8");
  const ids = lang => [...help.split(`<main data-lang="${lang}"`)[1].split("</main>")[0].matchAll(/<section[^>]* id="([^"]+)"/g)].map(m => m[1]);
  const en = ids("en"), zh = ids("zh");
  for (const bank of ["chase", "amex", "discover", "bofa", "bilt"]) assert.ok(en.includes(bank), bank);
  assert.deepEqual(zh, en.map(id => "zh-" + id));
  for (const id of [...en, ...zh]) assert.ok(help.includes(`href="#${id}"`), `no link to #${id}`);
  const csp = s => s.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(csp(help), csp(html));
});
