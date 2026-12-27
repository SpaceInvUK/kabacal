import assert from "node:assert/strict";
import { test } from "node:test";
import { act, addPlayer, colorOf, dotsOf, neighborsOf, newRoom, viewFor } from "../lib/game.mjs";

const ctx = { isOnline: () => true, canSkip: false };
const go = (room, p, a, args = {}, c = ctx) => act(room, p.id, a, args, c);
function table(n) {
  const room = newRoom("TEST", 0);
  const ps = Array.from({ length: n }, (_, i) => addPlayer(room, `t${i}`, `P${i}`));
  room.starterId = ps[0].id;
  go(room, ps[0], "start");
  return { room, ps };
}
const wrong = (p) => { const g = [...p.tiles]; g[0] = g[0] > 1 ? g[0] - 1 : g[1] > 2 ? 2 : (g[4] = g[4] < 60 ? g[4] + 1 : 59, 1); return g; };

test("cores e pontinhos seguem a prancheta original", () => {
  assert.deepEqual([1, 6, 56].map(colorOf), [0, 0, 0]);
  assert.deepEqual([5, 60].map(colorOf), [4, 4]);
  for (const [n, d] of [[1, 1], [6, 2], [11, 3], [16, 1], [37, 2], [23, 2], [47, 1], [60, 3], [55, 2], [28, 3]]) assert.equal(dotsOf(n), d, `n=${n}`);
});

test("preparação: uma peça de cada cor, em ordem, 5 abertas e nenhuma repetida", () => {
  for (const n of [2, 3, 4]) {
    const { room } = table(n);
    for (const p of room.players) {
      assert.deepEqual([...p.tiles].sort((a, b) => a - b), p.tiles);
      assert.equal(new Set(p.tiles.map(colorOf)).size, 5);
    }
    assert.equal(new Set(room.table.map(colorOf)).size, 5);
    const all = [...room.table, ...room.supply.flat(), ...room.players.flatMap((p) => p.tiles)];
    assert.equal(new Set(all).size, 60);
  }
});

test("a visão de cada pessoa nunca contém os próprios números", () => {
  const { room, ps } = table(3);
  for (const p of ps) {
    const v = viewFor(room, p.id, ctx);
    assert.ok(v.players.find((x) => x.id === p.id).tiles.every((t) => t.n === undefined));
    assert.ok(v.players.filter((x) => x.id !== p.id).every((x) => x.tiles.every((t) => t.n)));
    assert.ok(!JSON.stringify(v).includes("token"));
    assert.deepEqual(v.supply, [8, 8, 8, 8, 8]);
  }
});

test("turno: revelar, 6 abertos, pedir dica, passar a vez", () => {
  const { room, ps } = table(3);
  assert.throws(() => go(room, ps[1], "reveal", { color: 0 }), /notTurn/);
  assert.throws(() => go(room, ps[0], "ask", { n: room.table[0], kind: "pos", by: ps[1].id }));
  go(room, ps[0], "reveal", { color: 2 });
  assert.equal(room.table.length, 6);
  assert.throws(() => go(room, ps[0], "reveal", { color: 2 }));
  const n = room.table[5];
  assert.equal(colorOf(n), 2);
  assert.throws(() => go(room, ps[0], "ask", { n, kind: "pos", by: ps[0].id }), /pickNeighbor/);
  go(room, ps[0], "ask", { n, kind: "pos", by: ps[1].id });
  assert.deepEqual(ps[0].slots[ps[0].tiles.filter((t) => t < n).length], [n]);
  assert.equal(room.table.length, 5);
  assert.equal(room.players[room.turn], ps[1]);
  go(room, ps[1], "reveal", { color: 0 });
  const m = room.table[0];
  go(room, ps[1], "ask", { n: m, kind: "cmp", slot: 3, by: ps[2].id });
  assert.deepEqual(ps[1].cmp[3], [{ n: m, same: dotsOf(m) === dotsOf(ps[1].tiles[3]) }]);
});

test("com 4 pessoas só os dois vizinhos podem responder", () => {
  const { room, ps } = table(4);
  assert.deepEqual(neighborsOf(room, ps[0].id).sort(), [ps[1].id, ps[3].id].sort());
  assert.deepEqual(neighborsOf(table(2).room, 1), [2]);
});

test("declarar certo fora da vez vence na hora", () => {
  const { room, ps } = table(3);
  go(room, ps[2], "declare", { nums: ps[2].tiles });
  assert.equal(room.phase, "over");
  assert.equal(room.winnerId, ps[2].id);
});

test("ordem errada não gasta a chance; errar elimina e a vez passa", () => {
  const { room, ps } = table(3);
  assert.throws(() => go(room, ps[0], "declare", { nums: [...ps[0].tiles].reverse() }), /ascending/);
  assert.equal(ps[0].out, false);
  go(room, ps[0], "reveal", { color: 1 });
  go(room, ps[0], "declare", { nums: wrong(ps[0]) });
  assert.equal(ps[0].out, true);
  assert.equal(room.players[room.turn], ps[1]);
  assert.equal(room.step, "ask", "já há 6 abertos, não revela outro");
  assert.throws(() => go(room, ps[0], "declare", { nums: ps[0].tiles }), /usedChance/);
  go(room, ps[1], "declare", { nums: wrong(ps[1]) });
  assert.equal(room.phase, "over", "a última pessoa sem errar vence");
  assert.equal(room.winnerId, ps[2].id);
});

test("sair passa a vez; pular só com a pessoa desconectada", () => {
  const { room, ps } = table(3);
  assert.throws(() => go(room, ps[1], "skip"));
  go(room, ps[1], "skip", {}, { ...ctx, canSkip: true });
  assert.equal(room.players[room.turn], ps[1]);
  go(room, ps[1], "leave");
  assert.equal(room.players[room.turn], ps[2]);
  assert.deepEqual(neighborsOf(room, ps[2].id), [ps[0].id]);
  go(room, ps[0], "leave");
  assert.equal(room.winnerId, ps[2].id);
  assert.equal(room.hostId, ps[2].id);
  go(room, ps[2], "again");
  assert.equal(room.players.length, 1);
});

test("a partida chega ao fim da reserva sem travar", () => {
  for (const n of [2, 3, 4]) {
    const { room } = table(n);
    let turns = 0;
    while (room.step !== "final") {
      const p = room.players[room.turn];
      if (room.step === "reveal") go(room, p, "reveal", { color: room.supply.findIndex((s) => s.length) });
      go(room, p, "ask", { n: room.table[0], kind: turns % 2 ? "pos" : "cmp", slot: turns % 5, by: neighborsOf(room, p.id)[0] });
      assert.ok(++turns < 100);
    }
    assert.equal(turns, 60 - 5 * n);
    go(room, room.players[0], "declare", { nums: room.players[0].tiles });
    assert.equal(room.phase, "over");
  }
});
