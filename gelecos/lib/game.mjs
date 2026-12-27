// Regras do jogo. Módulo puro: não conhece rede nem banco de dados.
import { randomInt } from "node:crypto";
import { cleanLook } from "../public/gear.js";

export const COLORS = ["verde", "rosa", "azul", "vermelho", "laranja"];
export const MAX_PLAYERS = 4;
export const colorOf = (n) => (n - 1) % 5;
// Tabela da prancheta original: cada coluna de 5 números tem 1, 2, 3, 1, 2, 3... pontinhos.
export const dotsOf = (n) => (Math.floor((n - 1) / 5) % 3) + 1;

// A mensagem é uma chave: cada aparelho traduz para o seu idioma (public/i18n.js).
export class GameError extends Error {}
const fail = (msg) => { throw new GameError(msg); };

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function cleanName(raw) {
  const name = String(raw ?? "").replace(/[\p{C}\s]+/gu, " ").trim();
  return [...name].slice(0, 14).join("").trim() || fail("name");
}

export function newRoom(code, now) {
  return {
    code, createdAt: now, updatedAt: now, game: 0, phase: "lobby",
    hostId: null, starterId: null, nextId: 1, players: [],
    supply: [[], [], [], [], []], table: [], turn: 0, step: null,
    lastRevealed: null, log: [], logId: 0, winnerId: null, winReason: null,
  };
}

const present = (room) => room.players.filter((p) => !p.left);
const active = (room) => room.players.filter((p) => !p.left && !p.out);
const byId = (room, id) => room.players.find((p) => p.id === id);

export function addPlayer(room, token, rawName, { look, wins = 0, pid = null } = {}) {
  if (room.phase !== "lobby") fail("started");
  if (room.players.length >= MAX_PLAYERS) fail("full");
  let name = cleanName(rawName);
  for (let i = 2; room.players.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) {
    name = `${[...cleanName(rawName)].slice(0, 12).join("")} ${i}`;
  }
  const player = { id: room.nextId++, token, name, pid, look: cleanLook(look, wins), ...blank() };
  room.players.push(player);
  room.hostId ??= player.id;
  return player;
}

const blank = () => ({
  tiles: [], slots: [[], [], [], [], [], []], cmp: [[], [], [], [], []],
  out: false, left: false, guess: null,
});

function log(room, entry) {
  room.log.push({ id: ++room.logId, ...entry });
  if (room.log.length > 80) room.log.shift();
}

function start(room, me, { isOnline }) {
  if (room.phase !== "lobby") fail("already");
  if (me.id !== room.hostId && isOnline(room.hostId)) fail("hostStarts");
  if (room.players.length < 2) fail("need2");
  const piles = COLORS.map((_, c) => shuffle(Array.from({ length: 12 }, (_, i) => i * 5 + c + 1)));
  for (const p of room.players) {
    Object.assign(p, blank());
    p.tiles = piles.map((pile) => pile.pop()).sort((a, b) => a - b);
  }
  room.table = piles.map((pile) => pile.pop());
  room.supply = piles;
  room.game++;
  room.phase = "play";
  room.winnerId = room.winReason = room.lastRevealed = null;
  room.log = [];
  const first = room.players.findIndex((p) => p.id === room.starterId);
  room.turn = first >= 0 ? first : randomInt(room.players.length);
  log(room, { t: "start", p: room.players[room.turn].id });
  beginTurn(room);
}

function beginTurn(room) {
  const supplyLeft = room.supply.some((pile) => pile.length);
  // Se alguém saiu no meio da vez, já há 6 abertos: não se revela outro.
  if (room.table.length < 6 && supplyLeft) room.step = "reveal";
  else room.step = room.table.length ? "ask" : "final";
}

function nextTurn(room) {
  do room.turn = (room.turn + 1) % room.players.length;
  while (room.players[room.turn].out || room.players[room.turn].left);
  beginTurn(room);
}

function needTurn(room, me, step) {
  if (room.phase !== "play") fail("noGame");
  if (room.players[room.turn].id !== me.id) fail("notTurn");
  if (room.step !== step) fail("notNow");
}

export function neighborsOf(room, id) {
  const n = room.players.length;
  const at = room.players.findIndex((p) => p.id === id);
  const found = [];
  for (const dir of [1, -1]) {
    for (let k = 1; k < n; k++) {
      const p = room.players[(at + dir * k + n * k) % n];
      if (p.left) continue;
      if (!found.includes(p.id)) found.push(p.id);
      break;
    }
  }
  return found;
}

function reveal(room, me, { color }) {
  needTurn(room, me, "reveal");
  if (!Number.isInteger(color) || !room.supply[color]?.length) fail("noColor");
  const n = room.supply[color].pop();
  room.table.push(n);
  room.lastRevealed = n;
  room.step = "ask";
  log(room, { t: "reveal", p: me.id, n });
}

function ask(room, me, { n, kind, by, slot }) {
  needTurn(room, me, "ask");
  if (!room.table.includes(n)) fail("pickTable");
  if (!neighborsOf(room, me.id).includes(by)) fail("pickNeighbor");
  if (kind === "pos") {
    const at = me.tiles.filter((t) => t < n).length;
    me.slots[at].push(n);
    log(room, { t: "pos", p: me.id, by, n, slot: at });
  } else if (kind === "cmp") {
    if (!Number.isInteger(slot) || slot < 0 || slot > 4) fail("pickOwn");
    const same = dotsOf(me.tiles[slot]) === dotsOf(n);
    me.cmp[slot].push({ n, same });
    log(room, { t: "cmp", p: me.id, by, n, slot, c: colorOf(me.tiles[slot]), same });
  } else fail("notNow");
  room.table = room.table.filter((t) => t !== n);
  room.lastRevealed = null;
  nextTurn(room);
}

function finish(room, winner, reason) {
  room.phase = "over";
  room.step = null;
  room.winnerId = winner?.id ?? null;
  room.winReason = reason;
  log(room, { t: "win", p: room.winnerId, reason });
}

function dropFromPlay(room, me) {
  const alive = active(room);
  if (alive.length <= 1) finish(room, alive[0], "last");
  else if (room.players[room.turn].id === me.id) nextTurn(room);
}

function declare(room, me, { nums }) {
  if (room.phase !== "play") fail("noGame");
  if (me.out) fail("usedChance");
  if (!Array.isArray(nums) || nums.length !== 5 || nums.some((n) => !Number.isInteger(n) || n < 1 || n > 60)) {
    fail("fill5");
  }
  if (nums.some((n, i) => i && n <= nums[i - 1])) fail("ascending");
  me.guess = nums;
  if (nums.every((n, i) => n === me.tiles[i])) return finish(room, me, "exact");
  me.out = true;
  log(room, { t: "wrong", p: me.id, nums });
  dropFromPlay(room, me);
}

function leave(room, me) {
  if (room.phase === "play") {
    const wasActive = !me.out;
    me.left = true;
    log(room, { t: "left", p: me.id });
    if (wasActive) dropFromPlay(room, me);
  } else if (room.phase === "over") me.left = true;
  else room.players = room.players.filter((p) => p !== me);
  if (room.starterId === me.id) room.starterId = null;
  if (room.hostId === me.id) room.hostId = present(room)[0]?.id ?? null;
}

const ACTIONS = {
  start, reveal, ask, declare, leave,
  kick(room, me, { id }) {
    if (room.phase !== "lobby" || me.id !== room.hostId || id === me.id) fail("cantKick");
    const target = byId(room, id) ?? fail("goneAlready");
    leave(room, target);
  },
  starter(room, me, { id }) {
    if (room.phase !== "lobby" || me.id !== room.hostId) fail("hostStarter");
    room.starterId = byId(room, id)?.id ?? null;
  },
  look(room, me, { look, wins }) {
    const next = cleanLook(look, wins);
    // Quem recebeu ajuda não pode esconder o selo no meio da partida.
    if (room.phase === "play" && !me.out && me.look?.rookie) next.rookie = true;
    me.look = next;
  },
  skip(room, me, ctx) {
    if (room.phase !== "play" || !ctx.canSkip) fail("connected");
    log(room, { t: "skip", p: room.players[room.turn].id });
    nextTurn(room);
  },
  again(room) {
    if (room.phase !== "over") fail("notOver");
    room.players = present(room);
    for (const p of room.players) Object.assign(p, blank());
    Object.assign(room, { phase: "lobby", table: [], supply: [[], [], [], [], []], step: null, log: [], starterId: null });
  },
};

export function act(room, playerId, action, args, ctx) {
  const me = byId(room, playerId);
  if (!me || me.left) fail("notInRoom");
  if (!Object.hasOwn(ACTIONS, action)) fail("badAction");
  ACTIONS[action](room, me, { ...args, ...ctx });
}

// O que cada pessoa pode ver. Os próprios números NUNCA saem do servidor durante o jogo.
export function viewFor(room, id, { isOnline, canSkip }) {
  const playing = room.phase === "play";
  return {
    code: room.code, game: room.game, phase: room.phase, me: id,
    hostId: room.hostId, starterId: room.starterId,
    turnId: playing ? room.players[room.turn].id : null,
    step: room.step, table: room.table, supply: room.supply.map((pile) => pile.length),
    lastRevealed: room.lastRevealed, log: room.log,
    winnerId: room.winnerId, winReason: room.winReason,
    neighbors: playing ? neighborsOf(room, id) : [],
    canSkip: playing && canSkip,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, out: p.out, left: p.left, online: isOnline(p.id), guess: p.guess,
      look: p.look ?? cleanLook(),
      slots: p.slots, cmp: p.cmp,
      tiles: p.tiles.map((n) => (p.id === id && playing && !p.out ? { c: colorOf(n) } : { c: colorOf(n), n })),
    })),
  };
}
