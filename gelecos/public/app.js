import { COLORS, chip, colorOf, dotsOf, jelly } from "./jelly.js";
import qrcode from "./vendor/qrcode.js";

const $ = (sel, root = document) => root.querySelector(sel);
const app = $("#app"), dlg = $("#dlg");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Armazenamento que não quebra em navegação privada restrita.
const memory = {};
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(`gelecos:${key}`)); } catch { return memory[key] ?? null; } },
  set(key, value) { memory[key] = value; try { localStorage.setItem(`gelecos:${key}`, JSON.stringify(value)); } catch { /* fica só na memória */ } },
  del(key) { delete memory[key]; try { localStorage.removeItem(`gelecos:${key}`); } catch { /* idem */ } },
};
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, "0")).join("");
const cleanCode = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

let S = null;            // último estado recebido do servidor
let code = cleanCode(new URLSearchParams(location.search).get("sala"));
let pick = null;         // dica sendo montada: { n, by, cmp }
let shownLog = 0;        // última jogada já anunciada
let muted = store.get("mudo") ?? false;

// ================= conexão =================
let ws = null, wanted = null, retry = 0, retryTimer = 0, pingTimer = 0, hiddenTimer = 0, busy = false, seated = false, lastPong = 0;

function connect() {
  clearTimeout(retryTimer);
  if (!wanted || (ws && ws.readyState < 2)) return;
  seated = false;
  const sock = ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  const giveUp = setTimeout(() => sock.close(), 25_000);
  sock.onopen = () => {
    clearTimeout(giveUp);
    lastPong = Date.now();
    sock.send(JSON.stringify(wanted));
    clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (sock.readyState !== 1) return;
      if (!document.hidden && Date.now() - lastPong > 60_000) return drop(sock);
      sock.send('{"t":"ping"}');
    }, 25_000);
  };
  sock.onmessage = (e) => {
    if (sock !== ws) return;
    lastPong = Date.now();
    const msg = JSON.parse(e.data);
    if (msg.t !== "pong") receive(msg);
  };
  sock.onclose = (e) => {
    clearTimeout(giveUp);
    if (sock !== ws) return;
    ws = null;
    busy = false;
    clearInterval(pingTimer);
    if (!wanted) return;
    if (e.code === 4000) return net("A sala descansou um pouquinho.", true);
    if (document.hidden) return;
    net(retry || !S ? "Conectando…" : "Reconectando…");
    retryTimer = setTimeout(connect, e.code === 1012 ? 200 : Math.min(8000, 500 * 2 ** retry++));
  };
}
// Conexão que morreu calada: não espera o navegador perceber.
function drop(sock) {
  if (sock !== ws) return;
  sock.onclose({ code: 1006 });
  sock.close();
}

function net(text, button) {
  const box = $("#net");
  box.hidden = !text;
  box.innerHTML = text ? `<span>${text}</span>${button ? '<button class="btn small" data-do="wake">Voltar ao jogo</button>' : ""}` : "";
}
function wake() { retry = 0; net("Conectando…"); connect(); }

function enter(msg) {
  wanted = msg;
  busy = true;
  net("Entrando…");
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
  else connect();
}
function send(a, args = {}) {
  if (ws?.readyState !== 1) return toast("Sem conexão. Aguarde um instante.");
  ws.send(JSON.stringify({ t: "act", a, args }));
}

document.addEventListener("visibilitychange", () => {
  clearTimeout(hiddenTimer);
  // Aba esquecida no bolso se desliga sozinha, e volta quando a pessoa volta.
  if (document.hidden) hiddenTimer = setTimeout(() => ws?.close(), 3 * 60_000);
  else if (wanted && !ws) wake();
  else if (ws?.readyState === 1) {
    const sock = ws, at = Date.now();
    sock.send('{"t":"ping"}');
    setTimeout(() => { if (lastPong < at) drop(sock); }, 5000);
  }
});
addEventListener("online", () => { if (wanted && !ws) wake(); });

function receive(msg) {
  if (msg.t === "hello") {
    code = msg.code;
    store.set(`sala:${code}`, wanted.token);
    store.set("ultima", code);
    wanted = { t: "resume", code, token: wanted.token };
    history.replaceState(null, "", `?sala=${code}`);
    retry = 0;
    busy = false;
    seated = true;
    net("");
  } else if (msg.t === "state") {
    update(msg.s);
  } else if (msg.t === "bye") {
    goHome();
  } else if (msg.t === "err") {
    net("");
    const wasResume = wanted?.t === "resume";
    if (msg.code === "gone" && wasResume) { goHome(); toast(msg.msg); }
    else if (wasResume && !seated) ws?.close(); // falha passageira: tenta de novo
    else {
      if (wanted && !wasResume) { wanted = null; busy = false; ws?.close(); }
      toast(msg.msg);
    }
  }
}

function goHome() {
  if (code) store.del(`sala:${code}`);
  store.del("ultima");
  wanted = null;
  busy = false;
  S = null;
  pick = null;
  code = "";
  if (dlg.open) dlg.close();
  history.replaceState(null, "", location.pathname);
  net("");
  ws?.close();
  render();
}

// ================= estado =================
const me = () => S.players.find((p) => p.id === S.me);
const who = (id) => S.players.find((p) => p.id === id);
const name = (id) => (id === S.me ? "Você" : esc(who(id)?.name ?? "Alguém"));
const myTurn = () => S.phase === "play" && S.turnId === S.me;
const canPlay = () => S.phase === "play" && !me().out;

function update(next) {
  const before = S;
  S = next;
  if (!before || before.game !== S.game || before.phase !== S.phase) {
    pick = null;
    if (before && dlg.open && dlg.dataset.kind !== "regras") dlg.close();
    if (!before || before.phase !== S.phase) scrollTo(0, 0);
    if (!before || before.game !== S.game) shownLog = before ? 0 : S.log.at(-1)?.id ?? 0;
  }
  if (pick && (!myTurn() || S.step !== "ask" || !S.table.includes(pick.n))) pick = null;
  render();
  for (const entry of S.log) if (entry.id > shownLog) announce(entry);
  shownLog = S.log.at(-1)?.id ?? 0;
  if (myTurn() && !(before && before.turnId === S.me && before.phase === "play")) {
    sound("turn");
    navigator.vibrate?.(60);
  }
  document.title = myTurn() ? "Sua vez! · Gelecos" : "Gelecos: descubra os seus 5 números";
  if (S.phase === "over" && before?.phase === "play") setTimeout(openEnd, 700);
}

const show = (sel) => $(sel)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

function announce(e) {
  if (e.t === "reveal") sound("pop");
  // Leva o olhar para onde a coisa aconteceu, sem roubar a rolagem dos outros.
  if (e.p === S.me && e.t === "reveal") show("#center");
  if (e.p === S.me && (e.t === "pos" || e.t === "cmp")) show("#mine");
  if (e.t === "pos") sound("pop");
  if (e.t === "cmp") sound(e.same ? "yes" : "no");
  if (e.t === "wrong") { sound("no"); toast(`${name(e.p)} ${e.p === S.me ? "errou e está fora" : "errou e está fora da partida"}.`); }
  if (e.t === "left") toast(`${name(e.p)} saiu da partida.`);
  if (e.t === "win") sound("win");
}

function describe(e) {
  const p = name(e.p), mine = e.p === S.me;
  if (e.t === "start") return `<b>${p}</b> começa a partida.`;
  if (e.t === "reveal") return `<b>${p}</b> revelou ${chip(e.n)}`;
  if (e.t === "pos") {
    const place = e.slot === 0 ? "antes do 1º geleco" : e.slot === 5 ? "depois do 5º geleco" : `entre o ${e.slot}º e o ${e.slot + 1}º`;
    return `<b>${p}</b> perguntou a ${mine || e.by !== S.me ? name(e.by) : "você"} onde fica ${chip(e.n)}: <b>${place}</b>${mine ? " da sua fila" : ""}.`;
  }
  if (e.t === "cmp") return `<b>${p}</b> comparou ${chip(e.n)} com o ${e.slot + 1}º geleco (${COLORS[e.c]}). ${e.by === S.me ? "Você respondeu" : `${name(e.by)} respondeu`}: <b class="${e.same ? "yes" : "no"}">${e.same ? "Sim, mesmos pontinhos!" : "Não, pontinhos diferentes."}</b>`;
  if (e.t === "wrong") return `<b>${p}</b> declarou ${e.nums.join(", ")} e <b class="no">errou</b>.`;
  if (e.t === "left") return `<b>${p}</b> saiu da partida.`;
  if (e.t === "skip") return `A vez de <b>${mine ? "você" : p}</b> foi pulada.`;
  if (e.t === "win") return e.p ? `<b>${p}</b> venceu!` : "Partida encerrada.";
  return "";
}

// ================= prancheta (só neste aparelho) =================
const notesKey = () => `notas:${S.code}:${S.game}:${S.me}`;
function notes() {
  const n = store.get(notesKey());
  return { x: Array.isArray(n?.x) ? n.x : [], box: Array.isArray(n?.box) ? n.box : [0, 0, 0, 0, 0] };
}
const saveNotes = (n) => { store.set(notesKey(), n); renderBoard(); };
/** Tudo o que está à vista na mesa e portanto não pode ser meu. */
function visibleNumbers() {
  const seen = [...S.table];
  for (const p of S.players) {
    if (p.id !== S.me) for (const t of p.tiles) seen.push(t.n);
    for (const list of p.slots) seen.push(...list);
    for (const list of p.cmp) for (const h of list) seen.push(h.n);
  }
  return [...new Set(seen)];
}

// ================= telas =================
// Só troca o HTML do pedaço que mudou, para as animações não recomeçarem à toa.
function put(sel, html) {
  const el = $(sel);
  if (el && el._html !== html) { el._html = html; el.innerHTML = html; }
}
function frame(kind, html) {
  if (app.dataset.view === kind) return;
  app.dataset.view = kind;
  app.innerHTML = html;
}

function render() {
  if (!S) return renderHome();
  if (S.phase === "lobby") return renderLobby();
  renderGame();
}

const PARADE = `<div class="parade" aria-hidden="true">${[0, 1, 2, 3, 4].map((c) => jelly(c)).join("")}</div>`;

function renderHome() {
  app.dataset.view = "";
  const invited = code.length === 4;
  frame("home", `<section class="home">
    ${PARADE}
    <h1>Gelecos</h1>
    <p class="lead">Cinco gelecos guardam os seus números nas costas. Todo mundo vê, menos você. Descubra os cinco antes dos outros!</p>
    <form id="form" class="card">
      <label for="nome">Seu nome</label>
      <input id="nome" maxlength="14" autocomplete="nickname" enterkeyhint="go" required value="${esc(store.get("nome") ?? "")}">
      ${invited ? "" : `<button class="btn big" name="how" value="create">Criar uma sala</button><div class="or"><span>ou entre em uma</span></div>`}
      <label for="codigo">Código da sala</label>
      <div class="row"><input id="codigo" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(code)}">
      <button class="btn ${invited ? "big" : "alt"}" name="how" value="join">Entrar</button></div>
      ${invited ? '<button type="button" class="link" data-do="nocode">Quero criar outra sala</button>' : ""}
    </form>
    <button class="link" data-do="rules">Como se joga?</button>
  </section>`);
}

const inviteUrl = () => `${location.origin}${location.pathname}?sala=${S.code}`;
function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let path = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code para entrar na sala"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#2a1c4a" d="${path}"/></svg>`;
}
const invite = () => `<div class="invite">${qrSvg(inviteUrl())}<div><p>Código da sala</p><strong class="bigcode">${S.code}</strong>
  <button class="btn small alt" data-do="share">${navigator.share ? "Enviar convite" : "Copiar link"}</button></div></div>`;

function renderLobby() {
  frame("lobby", `<section class="lobby"><header class="bar"><span class="logo">Gelecos</span><span class="sp"></span><button class="link" data-do="rules">Como se joga?</button><button class="link" data-do="leave">Sair</button></header>
    <h2>Chame a turma</h2><div id="inv" class="card"></div><h2 id="count"></h2><ul id="people"></ul><div id="go"></div></section>`);
  const host = S.hostId === S.me, n = S.players.length;
  put("#inv", invite() + '<p class="hint">Aponte a câmera do celular para o QR code ou digite o código no site. Vale de perto e de longe.</p>');
  put("#count", `Na sala: ${n} de 4`);
  put("#people", S.players.map((p, i) => `<li class="card">${jelly((i * 2 + 1) % 5)}<span><b>${esc(p.name)}</b>${p.id === S.me ? " (você)" : ""}<small>${p.online ? (p.id === S.hostId ? "Criou a sala" : "Pronto para jogar") : "Desconectado"}</small></span>
    ${host && p.id !== S.me ? `<button class="link" data-do="kick" data-id="${p.id}" aria-label="Remover ${esc(p.name)}">Remover</button>` : ""}</li>`).join(""));
  const starter = S.starterId ? who(S.starterId) : null;
  put("#go", (host ? `<label for="starter">Quem começa? <small>(a regra é o mais novo)</small></label><select id="starter"><option value="0">Sorteio</option>${S.players.map((p) => `<option value="${p.id}" ${p.id === S.starterId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>` : "")
    + (host || !who(S.hostId)?.online
      ? `<button class="btn big" data-do="start" ${n < 2 ? "disabled" : ""}>${n < 2 ? "Esperando mais alguém…" : "Começar a partida"}</button>`
      : `<p class="wait">Esperando ${name(S.hostId)} começar… ${starter ? `Quem abre é ${name(starter.id)}.` : ""}</p>`));
}

function rack(p, mine) {
  const cells = [];
  const target = mine && pick?.cmp;
  for (let i = 0; i < 6; i++) {
    cells.push(`<div class="notch">${p.slots[i].map((n) => chip(n)).join("")}</div>`);
    if (i === 5) break;
    const t = p.tiles[i];
    const body = jelly(t.c, t.n, { cls: S.phase === "over" && S.winnerId === p.id ? "party" : "", label: t.n ? undefined : `Seu ${i + 1}º geleco, ${COLORS[t.c]}` });
    cells.push(`<div class="spot">${target ? `<button class="tap" data-do="cmp" data-slot="${i}">${body}</button>` : body}${p.cmp[i].map((h) => chip(h.n, `<em>${h.same ? "=" : "≠"}</em>`, h.same ? "same" : "diff")).join("")}</div>`);
  }
  return `<div class="rack ${mine ? "mine" : ""} ${target ? "choose" : ""}">${cells.join("")}</div>`;
}

function renderGame() {
  frame("game", `<div class="game">
    <header class="bar"><span class="logo">Gelecos</span><button class="pill" data-do="invite" id="codepill"></button><span class="sp"></span>
      <button class="link" data-do="mute" id="mute"></button><button class="link" data-do="history">Jogadas</button><button class="link" data-do="rules">Regras</button><button class="link" data-do="leave">Sair</button></header>
    <div class="cols"><section id="others" aria-label="Outros jogadores"></section><div class="left">
      <section id="center" aria-label="Centro da mesa"><div id="event" aria-live="polite"></div><div id="table"></div><div id="piles"></div></section>
      <section id="mine" aria-label="Seus gelecos"></section>
    </div>
    <section id="board" aria-label="Prancheta"></section></div>
    <div id="dock"></div></div>`);
  put("#codepill", `Sala ${S.code}`);
  put("#mute", muted ? "Som: não" : "Som: sim");

  const at = S.players.findIndex((p) => p.id === S.me);
  const others = S.players.map((_, i) => S.players[(at + i) % S.players.length]).slice(1);
  $("#others").dataset.n = others.length;
  put("#others", others.map((p) => `<article class="card foe ${S.turnId === p.id ? "turn" : ""} ${p.out || p.left ? "gone" : ""}">
    <h3><span>${esc(p.name)}</span><small>${status(p)}</small></h3>${rack(p)}</article>`).join(""));

  const last = S.log.filter((e) => e.t !== "reveal" || e === S.log.at(-1)).at(-1);
  put("#event", last ? describe(last) : "");
  const choosing = myTurn() && S.step === "ask";
  put("#table", S.table.map((n) => {
    const j = jelly(colorOf(n), n, { cls: n === S.lastRevealed ? "new" : "" });
    return choosing ? `<button class="tap ${pick?.n === n ? "on" : ""}" data-do="tile" data-n="${n}" aria-pressed="${pick?.n === n}">${j}</button>` : `<div>${j}</div>`;
  }).join("") || '<p class="hint">Não há mais gelecos abertos.</p>');
  put("#piles", `<span>Reserva</span>${S.supply.map((q, c) => `<span class="pile c${c}" aria-label="${q} na cor ${COLORS[c]}">${q}</span>`).join("")}`);

  const m = me();
  put("#mine", `<div class="card foe mineCard ${S.turnId === S.me ? "turn" : ""} ${m.out ? "gone" : ""}"><h3><span>Seus gelecos</span><small>${m.out ? "Você está fora. Veja os seus números!" : S.phase === "over" ? "" : "do menor para o maior"}</small></h3>${rack(m, true)}</div>`);
  renderBoard();
  renderDock();
}

function status(p) {
  if (p.left) return "Saiu";
  if (S.phase === "over") return p.id === S.winnerId ? "Venceu!" : p.out ? "Errou" : "";
  if (p.out) return "Errou, fora da partida";
  if (!p.online) return "Desconectado…";
  return S.turnId === p.id ? "Jogando agora" : "";
}

function renderBoard() {
  if (!$("#board")) return;
  const n = notes(), tiles = me().tiles;
  const cell = (v) => `<button class="cell c${colorOf(v)} ${n.x.includes(v) ? "x" : ""}" data-do="cross" data-n="${v}" aria-pressed="${n.x.includes(v)}" aria-label="${v}, ${dotsOf(v)} pontinhos${n.x.includes(v) ? ", riscado" : ""}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></button>`;
  put("#board", `<div class="card board"><h3><span>Sua prancheta</span><small>só você vê</small></h3>
    <div class="boxes"><span aria-hidden="true">−</span>${tiles.map((t, i) => `<select class="box c${t.c}" data-box="${i}" aria-label="Seu ${i + 1}º número, ${COLORS[t.c]}">${options(t.c, n.box[i], n.x)}</select>`).join("")}<span aria-hidden="true">+</span></div>
    <div class="grid">${COLORS.map((_, c) => Array.from({ length: 12 }, (_, k) => cell(k * 5 + c + 1)).join("")).join("")}</div>
    <div class="row tools"><button class="btn small alt" data-do="seen">Riscar os que estou vendo</button><button class="link" data-do="wipe">Limpar</button></div></div>`);
}
const options = (c, value, crossed) => `<option value="0">?</option>${Array.from({ length: 12 }, (_, k) => k * 5 + c + 1).map((v) => `<option value="${v}" ${v === value ? "selected" : ""}>${v}${crossed.includes(v) ? " ✕" : ""}</option>`).join("")}`;

function renderDock() {
  let html = "";
  if (S.phase === "over") {
    html = `<p><b>${S.winnerId ? `${name(S.winnerId)} venceu!` : "Partida encerrada."}</b></p><div class="acts"><button class="btn" data-do="again">Jogar de novo</button></div>`;
  } else if (!myTurn()) {
    html = S.step === "final"
      ? `<p><b>Acabaram os gelecos!</b> Agora é só deduzir e declarar.</p>`
      : `<p>${me().out ? "Você está assistindo. " : ""}Vez de <b>${name(S.turnId)}</b>.</p>`;
    if (S.canSkip) html += `<div class="acts"><button class="btn small alt" data-do="skip">Pular a vez (sem conexão)</button></div>`;
  } else if (S.step === "reveal") {
    html = `<p><b>Sua vez!</b> Revele um geleco da reserva. De que cor?</p><div class="acts five">${S.supply.map((q, c) => `<button class="tap" data-do="reveal" data-c="${c}" ${q ? "" : "disabled"} aria-label="Revelar ${COLORS[c]}, restam ${q}">${jelly(c)}</button>`).join("")}</div>`;
  } else if (S.step === "ask" && !pick) {
    html = `<p><b>Sua vez!</b> Toque em um dos gelecos abertos no centro para pedir uma dica com ele.</p>`;
  } else if (S.step === "ask") {
    const to = S.neighbors.length > 1
      ? `<span class="seg" role="group" aria-label="Pedir a dica para">${S.neighbors.map((id) => `<button data-do="by" data-id="${id}" aria-pressed="${pick.by === id}">${name(id)}</button>`).join("")}</span>` : "";
    html = pick.cmp
      ? `<p>${chip(pick.n)} tem os mesmos pontinhos de qual dos seus?</p><div class="acts five">${me().tiles.map((t, i) => `<button class="tap" data-do="cmp" data-slot="${i}" aria-label="Comparar com o seu ${i + 1}º, ${COLORS[t.c]}">${jelly(t.c)}</button>`).join("")}</div><button class="link" data-do="back">Voltar</button>`
      : `<p>Pedir uma dica com ${chip(pick.n)} a ${to || `<b>${name(pick.by)}</b>`}</p><div class="acts"><button class="btn" data-do="pos">Posição<small>onde ele se encaixa?</small></button><button class="btn" data-do="tocmp">Comparação<small>mesmos pontinhos?</small></button></div>`;
  } else html = `<p><b>Acabaram os gelecos!</b> Agora é só deduzir e declarar.</p>`;
  if (canPlay()) html += `<button class="btn shout" data-do="declare">Já sei!</button>`;
  put("#dock", html);
}

// ================= janelas =================
function open(kind, html) {
  dlg.dataset.kind = kind;
  document.body.append($("#toast"));
  dlg.innerHTML = html;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
const CLOSE = '<button class="btn small alt" data-do="close">Fechar</button>';

function openDeclare() {
  const n = notes();
  open("declarar", `<h2>Quais são os seus 5 números?</h2><p>Você só tem <b>uma chance</b>: se errar um, está fora da partida.</p>
    <div class="boxes">${me().tiles.map((t, i) => `<select class="box c${t.c}" data-guess="${i}" aria-label="${i + 1}º número, ${COLORS[t.c]}">${options(t.c, n.box[i], n.x)}</select>`).join("")}</div>
    <p id="dwarn" class="no" role="alert"></p>
    <div class="row"><button class="btn" data-do="shout">Declarar agora</button><button class="link" data-do="close">Pensar mais</button></div>`);
}
function submitGuess() {
  const nums = [...dlg.querySelectorAll("[data-guess]")].map((s) => Number(s.value));
  const warn = $("#dwarn");
  if (nums.some((n) => !n)) return void (warn.textContent = "Preencha os cinco números.");
  if (nums.some((n, i) => i && n <= nums[i - 1])) return void (warn.textContent = "Os números precisam crescer da esquerda para a direita.");
  dlg.close();
  send("declare", { nums });
}
function openEnd() {
  if (S?.phase !== "over") return;
  const w = who(S.winnerId);
  const mine = S.winnerId === S.me;
  open("fim", `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i class="c${i % 5}" style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.13}s"></i>`).join("")}</div>
    <h2>${w ? (mine ? "Você venceu!" : `${esc(w.name)} venceu!`) : "Partida encerrada"}</h2>
    ${w ? `<p>${S.winReason === "exact" ? "Os cinco números estavam certos:" : "Só restou uma pessoa sem errar. Os números eram:"}</p><div class="parade">${w.tiles.map((t) => jelly(t.c, t.n, { cls: "party" })).join("")}</div>` : ""}
    <div class="row"><button class="btn" data-do="again">Jogar de novo</button><button class="link" data-do="close">Ver a mesa</button></div>`);
}
function openRules() {
  open("regras", `<h2>Como se joga</h2>
    <p><b>Objetivo:</b> descobrir os seus 5 números antes dos outros.</p>
    <h3>Os gelecos</h3><p>São 60, de 1 a 60, em 5 cores. Cada um tem de 1 a 3 pontinhos nas costas. Você recebe um de cada cor, já em ordem crescente. Todos veem os seus números, menos você.</p>
    <div class="grid mini">${COLORS.map((_, c) => Array.from({ length: 12 }, (_, k) => k * 5 + c + 1).map((v) => `<span class="cell c${c}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></span>`).join("")).join("")}</div>
    <h3>Na sua vez</h3><ol><li><b>Revele</b> um geleco da reserva, da cor que quiser. Ficam 6 abertos no centro.</li>
    <li><b>Peça uma dica</b> a alguém ao seu lado, com um dos 6:<br><b>Posição:</b> onde esse número se encaixa na sua fila.<br><b>Comparação:</b> se ele tem a mesma quantidade de pontinhos que um dos seus.</li></ol>
    <p>O geleco usado fica ao lado da sua fila, à vista de todos. A resposta sai certinha, porque é o jogo que confere.</p>
    <h3>Já sei!</h3><p>A qualquer momento, mesmo fora da sua vez, declare os 5 números. Acertou tudo, venceu. Errou um, está fora e os outros continuam. Se todos menos uma pessoa errarem, ela vence.</p>
    <h3>Prancheta</h3><p>Toque nos números para riscar os que não podem ser seus, e anote os palpites nas 5 caixas de cima. Cada número existe uma vez só: tudo o que está à vista pode ser riscado.</p>${CLOSE}`);
}
const openHistory = () => open("jogadas", `<h2>Jogadas</h2><ol class="hist">${S.log.slice().reverse().map((e) => `<li>${describe(e)}</li>`).join("")}</ol>${CLOSE}`);
function confirmBox(text, yes, action) {
  open("confirmar", `<h2>${text}</h2><div class="row"><button class="btn" data-do="yes">${yes}</button><button class="link" data-do="close">Cancelar</button></div>`);
  confirmBox.action = action;
}

let toastTimer = 0;
function toast(text) {
  const box = $("#toast");
  // Um <dialog> aberto cobre a página: o aviso precisa estar dentro dele.
  (dlg.open ? dlg : document.body).append(box);
  box.innerHTML = text;
  box.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.classList.remove("on"); }, 4200);
}
dlg.addEventListener("close", () => document.body.append($("#toast")));

async function share() {
  const url = inviteUrl();
  try {
    if (navigator.share) return await navigator.share({ title: "Gelecos", text: `Vem jogar Gelecos! Sala ${S.code}`, url });
    await navigator.clipboard.writeText(url);
    toast("Link copiado!");
  } catch (err) {
    if (err.name !== "AbortError") toast(`Envie este link: ${esc(url)}`);
  }
}

// ================= toques =================
const DO = {
  rules: openRules, history: openHistory, share, wake,
  close: () => dlg.close(),
  nocode() { code = ""; history.replaceState(null, "", location.pathname); renderHome(); },
  invite: () => open("convite", `<h2>Sala ${S.code}</h2>${invite()}<p class="hint">Caiu ou trocou de aba? Abra o mesmo link no mesmo aparelho e você volta para o seu lugar.</p>${CLOSE}`),
  mute() { muted = !muted; store.set("mudo", muted); render(); sound("pop"); },
  leave: () => confirmBox(S.phase === "play" && !me().out ? "Sair da partida? Você não poderá voltar para ela." : "Sair da sala?", "Sair", () => {
    if (ws?.readyState === 1) send("leave"); else goHome();
  }),
  yes() { dlg.close(); confirmBox.action?.(); },
  start: () => send("start"),
  kick: (d) => send("kick", { id: Number(d.id) }),
  again() { if (dlg.open) dlg.close(); if (S.phase === "over") send("again"); },
  skip: () => send("skip"),
  reveal: (d) => send("reveal", { color: Number(d.c) }),
  tile(d) {
    const n = Number(d.n);
    pick = pick?.n === n ? null : { n, by: pick?.by ?? S.neighbors[0], cmp: pick?.cmp ?? false };
    render();
  },
  by(d) { pick.by = Number(d.id); render(); },
  back() { pick.cmp = false; render(); },
  tocmp() { pick.cmp = true; render(); },
  pos: () => send("ask", { n: pick.n, kind: "pos", by: pick.by }),
  cmp: (d) => send("ask", { n: pick.n, kind: "cmp", by: pick.by, slot: Number(d.slot) }),
  cross(d) {
    const v = Number(d.n), n = notes();
    n.x = n.x.includes(v) ? n.x.filter((k) => k !== v) : [...n.x, v];
    saveNotes(n);
    $(`#board [data-n="${v}"]`)?.focus({ preventScroll: true });
  },
  seen() { const n = notes(); n.x = [...new Set([...n.x, ...visibleNumbers()])]; saveNotes(n); },
  wipe: () => confirmBox("Limpar toda a prancheta?", "Limpar", () => saveNotes({ x: [], box: [0, 0, 0, 0, 0] })),
  declare: openDeclare, shout: submitGuess,
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (el && !el.disabled) DO[el.dataset.do]?.(el.dataset);
  else if (e.target === dlg) dlg.close();
});
document.addEventListener("change", (e) => {
  const { box, guess } = e.target.dataset;
  if (box ?? guess) {
    const n = notes();
    n.box[Number(box ?? guess)] = Number(e.target.value);
    saveNotes(n);
  }
  if (e.target.id === "starter") send("starter", { id: Number(e.target.value) });
});
document.addEventListener("input", (e) => { if (e.target.id === "codigo") e.target.value = cleanCode(e.target.value); });
// Enter no campo do código entra na sala, em vez de criar outra.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.target.id !== "codigo") return;
  e.preventDefault();
  $("#form").requestSubmit($('#form [value="join"]'));
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy) return;
  const nome = $("#nome").value.trim();
  if (!nome) return $("#nome").focus();
  store.set("nome", nome);
  const typed = cleanCode($("#codigo").value);
  if (e.submitter?.value === "create") return enter({ t: "create", name: nome, token: newToken() });
  if (typed.length < 4) { toast("O código tem 4 letras."); return $("#codigo").focus(); }
  enter({ t: "join", code: typed, name: nome, token: store.get(`sala:${typed}`) ?? newToken() });
});

// ================= som =================
let audio = null;
const TUNES = { pop: [[520, 0]], turn: [[523, 0], [784, 0.12]], yes: [[660, 0], [880, 0.1]], no: [[330, 0], [247, 0.13]], win: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]] };
addEventListener("pointerdown", () => {
  try { audio ??= new AudioContext(); if (audio.state === "suspended") audio.resume(); } catch { /* sem áudio */ }
}, { passive: true });
function sound(kind) {
  if (muted || audio?.state !== "running") return;
  for (const [freq, at] of TUNES[kind]) {
    const t = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq * 0.8, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }
}

// ================= início =================
renderHome();
{
  const back = code || (store.get("ultima") ?? "");
  const token = back && store.get(`sala:${back}`);
  if (token) { code = back; enter({ t: "resume", code, token }); }
}
