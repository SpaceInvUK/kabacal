// Salas em tempo real: recebe conexões WebSocket, aplica as regras e salva cada jogada.
// `store` é a fonte da verdade; a memória é só cache (a Netlify troca de instância quando quer).
import { createHash, randomInt } from "node:crypto";
import { GameError, act, addPlayer, newRoom, viewFor } from "./game.mjs";

const LETTERS = "BCDFGHJKLMNPQRSTVWXZ"; // sem vogais: não forma palavras nem confunde com 0 e 1
const HOUR = 3600_000;
const TOKEN = /^[\w-]{20,64}$/;
const makeCode = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
export const normalizeCode = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

export class Rooms {
  constructor(store, { skipAfter = 20_000, idleAfter = 20 * 60_000, deadAfter = 130_000, keepFor = 24 * HOUR } = {}) {
    Object.assign(this, { store, skipAfter, idleAfter, deadAfter, keepFor });
    this.live = new Map();
    this.sockets = new Set();
    this.lastSweep = 0;
    this.timer = setInterval(() => this.#tick(), 30_000);
    this.timer.unref?.();
  }

  // ---------- conexões ----------
  connect(ws) {
    const conn = { ws, code: null, playerId: null, pid: null, wins: 0, games: 0, seen: Date.now(), budget: 30, budgetAt: Date.now(), queue: Promise.resolve() };
    this.sockets.add(conn);
    ws.on("message", (raw) => {
      conn.seen = Date.now();
      if (conn.seen - conn.budgetAt > 10_000) { conn.budget = 30; conn.budgetAt = conn.seen; }
      if (conn.budget-- <= 0) return ws.close(1008, "rate");
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "ping") return send(ws, { t: "pong" });
      conn.queue = conn.queue.then(() => this.#handle(conn, msg)).catch((err) => {
        const known = err instanceof GameError;
        if (!known) console.error("Falha ao processar mensagem:", err);
        send(ws, { t: "err", code: err.code, key: known ? err.message : "server" });
      });
    });
    ws.on("close", () => { this.sockets.delete(conn); this.#detach(conn); });
    ws.on("error", () => ws.terminate?.());
  }

  shutdown() {
    clearInterval(this.timer);
    for (const conn of this.sockets) conn.ws.close(1012, "restart");
  }

  async #handle(conn, msg) {
    if (msg.t === "create") {
      const token = checkToken(msg.token);
      this.#sweep();
      const who = await this.#identify(conn, msg);
      for (let tries = 0; tries < 12; tries++) {
        const room = newRoom(makeCode(), Date.now());
        const player = addPlayer(room, token, msg.name, who);
        const saved = await this.store.create(room.code, room);
        if (!saved) continue;
        const entry = this.#entry(room.code);
        entry.room = room;
        entry.etag = saved.etag;
        return this.#attach(conn, entry, player.id);
      }
      throw new Error("sem códigos livres");
    }
    if (msg.t === "join" || msg.t === "resume") {
      const token = checkToken(msg.token);
      const code = normalizeCode(msg.code);
      const who = await this.#identify(conn, msg);
      let playerId;
      const entry = this.#entry(code);
      entry.pending++; // segura a sala na memória até a conexão ser anexada
      try {
        await this.#change(code, (room) => {
          // Repetir a entrada com o mesmo token devolve o mesmo lugar, sem duplicar a pessoa.
          const known = room.players.find((p) => p.token === token && !p.left);
          if (known) { playerId = known.id; return false; }
          if (msg.t === "resume") throw coded("notInRoom", "gone");
          playerId = addPlayer(room, token, msg.name, who).id;
        }, true);
        this.#attach(conn, entry, playerId);
      } finally { entry.pending--; this.#release(entry); }
      return;
    }
    if (msg.t === "act") {
      if (!conn.code) throw coded("joinFirst", "gone");
      const { code, playerId } = conn;
      const entry = this.#entry(code);
      let ended = false;
      await this.#change(code, (room) => {
        const before = room.phase;
        act(room, playerId, String(msg.a), msg.args ?? {}, { ...this.#ctx(entry, room), wins: conn.wins });
        ended = before === "play" && room.phase === "over";
      });
      entry.lastAct = Date.now();
      const room = entry.room;
      this.#broadcast(entry);
      if (ended) await this.#reward(entry, room);
    }
  }

  // ---------- perfil ----------
  // A chave secreta fica no aparelho; aqui só entra o resumo dela.
  async #identify(conn, msg) {
    if (typeof msg.profile === "string" && TOKEN.test(msg.profile)) {
      conn.pid = createHash("sha256").update(msg.profile).digest("hex").slice(0, 40);
      const found = await this.store.profiles.get(conn.pid);
      conn.wins = found?.data.wins ?? 0;
      conn.games = found?.data.games ?? 0;
    }
    return { look: msg.look, wins: conn.wins, pid: conn.pid };
  }

  // Quem conta as vitórias é o servidor: é o que libera os acessórios.
  async #reward(entry, room) {
    const match = `${room.code}-${room.createdAt}-${room.game}`;
    await Promise.all(room.players.filter((p) => p.pid).map(async (p) => {
      const mine = await this.#credit(p.pid, match, p.id === room.winnerId);
      if (!mine) return;
      for (const conn of entry.conns) {
        if (conn.pid !== p.pid) continue;
        conn.wins = mine.wins;
        conn.games = mine.games;
        send(conn.ws, { t: "me", wins: mine.wins, games: mine.games });
      }
    }));
  }

  async #credit(pid, match, won) {
    for (let tries = 0; tries < 5; tries++) {
      const found = await this.store.profiles.get(pid);
      const old = found?.data ?? { wins: 0, games: 0, last: null };
      if (old.last === match) return old;
      const next = { wins: old.wins + (won ? 1 : 0), games: old.games + 1, last: match };
      const saved = found ? await this.store.profiles.replace(pid, next, found.etag) : await this.store.profiles.create(pid, next);
      if (saved) return next;
    }
    console.error("Não foi possível registrar o resultado no perfil.");
    return null;
  }

  // ---------- estado ----------
  #entry(code) {
    let entry = this.live.get(code);
    if (!entry) {
      entry = { code, room: null, etag: null, conns: new Set(), offline: new Map(), loadedAt: Date.now(), lastAct: Date.now(), chain: Promise.resolve(), pending: 0 };
      this.live.set(code, entry);
    }
    return entry;
  }

  async #load(entry) {
    const found = entry.code.length === 4 ? await this.store.get(entry.code) : null;
    if (!found) throw coded("noRoom", "gone");
    entry.room = found.data;
    entry.etag = found.etag;
  }

  // Uma alteração por vez em cada sala; só vale depois de gravada.
  #change(code, fn, fresh = false) {
    const entry = this.#entry(code);
    entry.pending++;
    const job = entry.chain.then(async () => {
      for (let tries = 0; tries < 5; tries++) {
        const cached = !fresh && entry.room && !tries;
        if (!cached) await this.#load(entry);
        const draft = structuredClone(entry.room);
        try {
          if (fn(draft) === false) return;
        } catch (err) {
          // A recusa pode vir de um cache velho: confere com o que está gravado antes de negar.
          if (!cached || !(err instanceof GameError)) throw err;
          const before = entry.etag;
          await this.#load(entry);
          if (entry.etag === before) throw err;
          continue;
        }
        draft.updatedAt = Date.now();
        const saved = await this.store.replace(code, draft, entry.etag);
        if (saved) { entry.room = draft; entry.etag = saved.etag; return; }
        // Outra instância gravou antes (troca de deploy): recarrega e refaz.
      }
      throw new Error("conflito de gravação persistente");
    }).finally(() => { entry.pending--; this.#release(entry); });
    entry.chain = job.catch(() => {});
    return job;
  }

  #release(entry) {
    if (!entry.conns.size && !entry.pending && this.live.get(entry.code) === entry) this.live.delete(entry.code);
  }

  #attach(conn, entry, playerId) {
    if (conn.ws.readyState !== 1) return this.#release(entry);
    this.#detach(conn);
    this.live.set(entry.code, entry);
    conn.code = entry.code;
    conn.playerId = playerId;
    entry.conns.add(conn);
    entry.offline.delete(playerId);
    entry.lastAct = Date.now();
    send(conn.ws, { t: "hello", code: entry.code, wins: conn.wins, games: conn.games });
    this.#broadcast(entry);
    this.#later(entry);
  }

  #detach(conn) {
    const entry = conn.code && this.live.get(conn.code);
    conn.code = null;
    if (!entry || !entry.conns.delete(conn)) return;
    if (![...entry.conns].some((c) => c.playerId === conn.playerId)) entry.offline.set(conn.playerId, Date.now());
    this.#broadcast(entry);
    this.#later(entry);
    this.#release(entry);
  }

  // Depois do prazo, avisa que já dá para pular a vez de quem caiu.
  #later(entry) {
    setTimeout(() => this.#broadcast(entry), this.skipAfter + 200).unref?.();
  }

  #ctx(entry, room = entry.room) {
    const isOnline = (id) => [...entry.conns].some((c) => c.playerId === id);
    const turnId = room.players[room.turn]?.id;
    const since = entry.offline.get(turnId) ?? entry.loadedAt;
    return { isOnline, canSkip: !isOnline(turnId) && Date.now() - since >= this.skipAfter };
  }

  #broadcast(entry) {
    if (!entry.room) return;
    const ctx = this.#ctx(entry);
    for (const conn of [...entry.conns]) {
      const player = entry.room.players.find((p) => p.id === conn.playerId && !p.left);
      if (player) send(conn.ws, { t: "state", s: viewFor(entry.room, player.id, ctx) });
      else {
        entry.conns.delete(conn);
        conn.code = null;
        send(conn.ws, { t: "bye" });
      }
    }
    this.#release(entry);
  }

  // ---------- manutenção ----------
  #tick() {
    const now = Date.now();
    for (const conn of this.sockets) if (now - conn.seen > this.deadAfter) conn.ws.terminate();
    // Sala esquecida aberta não pode ficar gastando os créditos da hospedagem.
    for (const entry of this.live.values()) {
      if (now - entry.lastAct > this.idleAfter) for (const conn of entry.conns) conn.ws.close(4000, "idle");
    }
    for (const conn of this.sockets) if (!conn.code && now - conn.seen > 60_000) conn.ws.close(4000, "idle");
  }

  #sweep() {
    if (Date.now() - this.lastSweep < HOUR) return;
    this.lastSweep = Date.now();
    this.store.removeOlderThan(Date.now() - this.keepFor, (code) => this.live.has(code))
      .catch((err) => console.error("Falha na limpeza de salas:", err));
  }
}

function send(ws, data) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
}
function coded(key, code) {
  return Object.assign(new GameError(key), { code });
}
function checkToken(token) {
  if (typeof token !== "string" || !TOKEN.test(token)) throw new GameError("badToken");
  return token;
}
