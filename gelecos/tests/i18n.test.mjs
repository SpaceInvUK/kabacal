import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { LANGS, detect } from "../public/i18n.js";

test("os três idiomas têm exatamente as mesmas frases", () => {
  const shape = (o) => Object.keys(o).sort().map((k) => `${k}:${typeof o[k]}`);
  for (const lang of ["it", "en"]) {
    // logStart e outros podem ignorar parâmetros, mas o tipo precisa ser o mesmo.
    assert.deepEqual(shape(LANGS[lang]), shape(LANGS.pt), lang);
    assert.deepEqual(shape(LANGS[lang].err), shape(LANGS.pt.err), lang);
  }
});

test("todo texto usado na tela e todo erro do servidor têm tradução", async () => {
  const read = (f) => readFile(new URL(f, import.meta.url), "utf8");
  const ui = (await read("../public/app.js")) + (await read("../public/jelly.js"));
  for (const [, key] of ui.matchAll(/\bT\.(\w+)/g)) assert.ok(key in LANGS.en, key);
  const server = (await read("../lib/game.mjs")) + (await read("../lib/rooms.mjs"));
  const keys = [...server.matchAll(/(?:fail|coded|GameError)\("([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 20);
  for (const key of [...keys, "server"]) assert.ok(key in LANGS.en.err, key);
});

test("o idioma segue o aparelho, com inglês para os demais", () => {
  assert.equal(detect(["pt-BR", "en"]), "pt");
  assert.equal(detect(["it-IT"]), "it");
  assert.equal(detect(["en-GB"]), "en");
  assert.equal(detect(["de-DE", "it-CH", "en"]), "it");
  assert.equal(detect(["ja"]), "en");
  assert.equal(detect(["constructor", undefined]), "en");
});
