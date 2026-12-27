import assert from "node:assert/strict";
import { once } from "node:events";
import { after, test } from "node:test";
import WebSocket from "ws";
import { createGameServer } from "../lib/http.mjs";
import { Rooms } from "../lib/rooms.mjs";
import { memoryStore } from "../lib/stores.mjs";

const open = [];
async function boot(store = memoryStore(), opts = {}) {
  const rooms = new Rooms(store, opts);
  const server = createGameServer(rooms).listen(0);
  await once(server, "listening");
  open.push(() => { rooms.shutdown(); server.closeAllConnections(); server.close(); });
  return { rooms, url: `ws://localhost:${server.address().port}/ws` };
}
after(() => open.forEach((f) => f()));

class Client {
  constructor(url, token) { this.ws = new WebSocket(url); this.token = token.padEnd(24, "x"); this.inbox = []; this.waiting = [];
    this.ws.on("message", (raw) => { const m = JSON.parse(raw); if (m.t === "state") this.s = m.s; this.inbox.push(m); this.waiting.forEach((f) => f()); }); }
  async send(m) { if (this.ws.readyState === 0) await once(this.ws, "open"); this.ws.send(JSON.stringify({ token: this.token, ...m })); return this; }
  act(a, args) { return this.send({ t: "act", a, args }); }
  async until(test) {
    for (const end = Date.now() + 3000; Date.now() < end;) {
      const hit = this.inbox.findIndex(test);
      if (hit >= 0) return this.inbox.splice(0, hit + 1).at(-1);
      await new Promise((ok) => { const t = setTimeout(ok, 100); this.waiting = [() => { clearTimeout(t); ok(); }]; });
    }
    throw new Error("tempo esgotado: " + JSON.stringify(this.inbox).slice(0, 400));
  }
  state(test = () => true) { return this.until((m) => m.t === "state" && test(m.s)).then((m) => m.s); }
}

async function pair(url) {
  const a = new Client(url, "ana"), b = new Client(url, "bia");
  await a.send({ t: "create", name: "Ana" });
  const { code } = await a.until((m) => m.t === "hello");
  await b.send({ t: "join", code: code.toLowerCase(), name: "Bia" });
  await a.state((s) => s.players.length === 2);
  return { a, b, code };
}

test("sala, entrada repetida, sala inexistente e partida sincronizada", async () => {
  const { url } = await boot();
  const { a, b, code } = await pair(url);
  const c = new Client(url, "cid");
  await c.send({ t: "join", code: "ZZZZ", name: "Cid" });
  assert.equal((await c.until((m) => m.t === "err")).code, "gone");
  const b2 = new Client(url, "bia");
  await b2.send({ t: "join", code, name: "Bia" });
  assert.equal((await b2.state()).players.length, 2, "mesmo token não duplica");
  await a.act("start");
  const sb = await b.state((s) => s.phase === "play");
  assert.ok(sb.players[1].tiles.every((t) => !t.n) && sb.players[0].tiles.every((t) => t.n));
  await c.send({ t: "join", code, name: "Cid" });
  assert.equal((await c.until((m) => m.t === "err")).key, "started");
});

test("quatro entradas simultâneas não se perdem e a quinta é recusada", async () => {
  const { url } = await boot();
  const { code } = await pair(url);
  const more = ["c", "d", "e"].map((t) => new Client(url, t));
  await Promise.all(more.map((m) => m.send({ t: "join", code, name: "Zé" })));
  const results = await Promise.all(more.map((m) => m.until((x) => x.t === "hello" || x.t === "err")));
  assert.equal(results.filter((r) => r.t === "hello").length, 2);
});

test("a partida sobrevive à troca de servidor e gravações concorrentes não se perdem", async () => {
  const store = memoryStore();
  const one = await boot(store), two = await boot(store);
  const { a, b, code } = await pair(one.url);
  await a.act("start");
  const s = await a.state((x) => x.phase === "play");
  const b2 = new Client(two.url, "bia");
  await b2.send({ t: "resume", code });
  assert.equal((await b2.state()).phase, "play");
  const mover = s.turnId === s.me ? a : b2, other = mover === a ? b2 : a;
  await mover.act("reveal", { color: 0 });
  await mover.state((x) => x.table.length === 6);
  // O outro servidor tem cache velho: precisa recarregar antes de aplicar.
  const n = mover.s.table[0], by = mover.s.neighbors[0];
  await mover.act("ask", { n, kind: "pos", by });
  await mover.state((x) => x.table.length === 5);
  await other.act("reveal", { color: 1 });
  const merged = await other.state((x) => x.table.length === 6);
  assert.ok(!merged.table.includes(n));
});

test("queda libera pular a vez só depois do prazo", async () => {
  const { url } = await boot(memoryStore(), { skipAfter: 300 });
  const { a, b } = await pair(url);
  await a.act("start");
  const s = await a.state((x) => x.phase === "play");
  await b.state((x) => x.phase === "play");
  const [turn, rest] = s.turnId === s.me ? [a, b] : [b, a];
  await rest.act("skip");
  await rest.until((m) => m.t === "err");
  turn.ws.close();
  assert.equal((await rest.state((x) => x.players.some((p) => !p.online))).canSkip, false);
  await rest.state((x) => x.canSkip);
  await rest.act("skip");
  assert.equal((await rest.state((x) => x.turnId === x.me)).step, "reveal");
});

test("remover alguém da sala avisa a pessoa; mensagens inválidas não derrubam nada", async () => {
  const { url } = await boot();
  const { a, b } = await pair(url);
  b.ws.send("lixo"); b.ws.send("null"); b.ws.send('{"t":"act","a":"constructor"}');
  assert.equal((await b.until((m) => m.t === "err")).key, "badAction");
  await a.act("kick", { id: b.s.me });
  await b.until((m) => m.t === "bye");
  assert.equal((await a.state((s) => s.players.length === 1)).players.length, 1);
});

test("a vitória vai para o perfil do vencedor, uma vez só, e volta ao entrar em outra sala", async () => {
  const store = memoryStore();
  const { url } = await boot(store);
  const a = new Client(url, "ana"), b = new Client(url, "bia"), key = (k) => k.repeat(30);
  await a.send({ t: "create", name: "Ana", profile: key("a"), look: { avatar: 4, wall: "ondas" } });
  const hello = await a.until((m) => m.t === "hello");
  assert.equal(hello.wins, 0);
  await b.send({ t: "join", code: hello.code, name: "Bia", profile: key("b"), look: { avatar: 1, rookie: true } });
  const lobby = await a.state((s) => s.players.length === 2);
  assert.deepEqual(lobby.players.map((p) => [p.look.avatar, p.look.wall, p.look.rookie]), [[4, "ondas", false], [1, "liso", true]]);
  await a.act("start");
  const nums = (await b.state((s) => s.phase === "play")).players[0].tiles.map((t) => t.n);
  await a.act("declare", { nums });
  assert.deepEqual(await a.until((m) => m.t === "me"), { t: "me", wins: 1, games: 1 });
  assert.deepEqual(await b.until((m) => m.t === "me"), { t: "me", wins: 0, games: 1 });
  assert.ok(![...store.profiles.map.keys()].some((k) => k.includes(key("a"))), "a chave secreta não é guardada");
  const again = new Client(url, "outra");
  await again.send({ t: "create", name: "Ana", profile: key("a") });
  assert.equal((await again.until((m) => m.t === "hello")).wins, 1);
});
