import assert from "node:assert/strict";
import { test } from "node:test";
import { act, addPlayer, newRoom, viewFor } from "../lib/game.mjs";
import { ITEMS, cleanLook } from "../public/gear.js";
import { candidates } from "../public/deduce.js";
import { dotsOf } from "../public/jelly.js";

const ctx = { isOnline: () => true, canSkip: false, wins: 0 };

test("acessório só entra no corpo depois das vitórias, e os outros veem", () => {
  ITEMS.push({ id: "teste", slot: "rosto", wins: 2, name: {}, art: () => "" });
  try {
    const look = { avatar: 3, wall: "nuvens", gear: { rosto: "teste", cabeca: "teste", x: "y" } };
    assert.deepEqual(cleanLook(look, 1).gear, {});
    assert.deepEqual(cleanLook(look, 2), { avatar: 3, wall: "nuvens", rookie: false, gear: { rosto: "teste" } });
    const room = newRoom("TEST", 0);
    const a = addPlayer(room, "a", "Ana", { look, wins: 2, pid: "segredo" }), b = addPlayer(room, "b", "Bia");
    const seen = viewFor(room, b.id, ctx);
    assert.deepEqual(seen.players[0].look, cleanLook(look, 2));
    assert.ok(!JSON.stringify(seen).includes("segredo"));
    act(room, a.id, "look", { look, wins: 99 }, ctx);
    assert.deepEqual(a.look.gear, {}, "o cliente não inventa vitórias");
  } finally { ITEMS.pop(); }
});

test("personalização inválida cai no padrão", () => {
  for (const bad of [null, 5, "x", { avatar: 9, wall: "<b>", gear: { rosto: "__proto__" }, rookie: "sim" }]) {
    assert.deepEqual(cleanLook(bad), { avatar: 0, wall: "liso", rookie: false, gear: {} });
  }
});

test("o selo Rookie não sai no meio da partida, mas sai na próxima", () => {
  const room = newRoom("TEST", 0);
  const a = addPlayer(room, "a", "Ana", { look: { rookie: true } });
  addPlayer(room, "b", "Bia");
  act(room, a.id, "start", {}, ctx);
  act(room, a.id, "look", { look: { rookie: false, avatar: 2 } }, ctx);
  assert.equal(a.look.rookie, true);
  assert.equal(a.look.avatar, 2);
  act(room, a.id, "declare", { nums: a.tiles }, ctx);
  act(room, a.id, "again", {}, ctx);
  act(room, a.id, "look", { look: { rookie: false } }, ctx);
  assert.equal(a.look.rookie, false);
});

// Força bruta: um número é possível se existe uma fila completa que respeita todas as dicas.
function brute({ tiles, slots, cmp, seen }) {
  const found = tiles.map(() => new Set()), row = [];
  (function walk(i) {
    if (i === 5) {
      if (slots.every((nums, at) => nums.every((n) => row.filter((v) => v < n).length === at))) row.forEach((v, k) => found[k].add(v));
      return;
    }
    for (let v = tiles[i].c + 1; v <= 60; v += 5) {
      if ((i && v <= row[i - 1]) || seen.includes(v) || cmp[i].some((h) => (dotsOf(h.n) === dotsOf(v)) !== h.same)) continue;
      row[i] = v; walk(i + 1); row.length = i;
    }
  })(0);
  return found.map((s) => [...s].sort((a, b) => a - b));
}

test("a ajuda Rookie elimina tudo o que é impossível e nunca o número certo", () => {
  for (let round = 0; round < 25; round++) {
    const room = newRoom("TEST", 0), n = 2 + (round % 3);
    for (let i = 0; i < n; i++) addPlayer(room, `t${i}`, `P${i}`);
    act(room, 1, "start", {}, ctx);
    for (let turn = 0; turn < 26 && room.step !== "final"; turn++) {
      const p = room.players[room.turn];
      if (room.step === "reveal") act(room, p.id, "reveal", { color: room.supply.findIndex((s) => s.length) }, ctx);
      const by = viewFor(room, p.id, ctx).neighbors[0];
      act(room, p.id, "ask", { n: room.table[turn % room.table.length], kind: (turn + round) % 3 ? "pos" : "cmp", slot: turn % 5, by }, ctx);
      if (turn % 6 !== 5) continue;
      const v = viewFor(room, 1, ctx), me = v.players[0];
      const seen = [...v.table, ...v.players.slice(1).flatMap((q) => q.tiles.map((t) => t.n)), ...v.players.flatMap((q) => [...q.slots.flat(), ...q.cmp.flat().map((h) => h.n)])];
      const input = { tiles: me.tiles, slots: me.slots, cmp: me.cmp, seen }, got = candidates(input);
      assert.deepEqual(got, brute(input));
      room.players[0].tiles.forEach((t, i) => assert.ok(got[i].includes(t)));
    }
  }
});
