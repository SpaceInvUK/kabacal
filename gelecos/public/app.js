import { LANGS, LANG_NAMES, T, detect, use } from "./i18n.js";
import { candidates } from "./deduce.js";
import { ITEMS, WALLS, cleanLook, itemById, unlocked } from "./gear.js";
import { chip, colorOf, dotsOf, jelly } from "./jelly.js";
import { TurnScreen } from "./turn.js";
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

// Perfil: a chave secreta identifica a pessoa no servidor, que é quem conta as vitórias.
if (!store.get("chave")) store.set("chave", newToken());
let wins = store.get("vitorias") ?? 0;
let look = cleanLook(store.get("perfil") ?? { avatar: Math.floor(Math.random() * 5) }, wins);
function setLook(patch) {
  look = cleanLook({ ...look, ...patch }, wins);
  store.set("perfil", look);
  if (S) send("look", { look });
}
function setWins(n) {
  if (!Number.isInteger(n)) return;
  const fresh = ITEMS.filter((item) => unlocked(item, n) && !unlocked(item, wins));
  wins = n;
  store.set("vitorias", n);
  return fresh;
}

// Segue o idioma do aparelho; a escolha manual, se houver, tem prioridade.
function setLang(lang) {
  use(lang);
  document.documentElement.lang = { pt: "pt-BR" }[lang] ?? lang;
  setTitle();
}

let S = null;            // último estado recebido do servidor
let code = cleanCode(new URLSearchParams(location.search).get("sala"));
let pick = null;         // dica sendo montada: { n, by, cmp }
let flying = 0;           // número voando para o centro: o lugar dele fica vazio até chegar
let shownLog = 0;        // última jogada já anunciada
let muted = store.get("mudo") ?? false;
const turn = new TurnScreen($("#turn"), app);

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
    if (e.code === 4000) return net(T.rested, true);
    if (document.hidden) return;
    net(retry || !S ? T.connecting : T.reconnecting);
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
  box.innerHTML = text ? `<span>${text}</span>${button ? `<button class="btn small" data-do="wake">${T.backToGame}</button>` : ""}` : "";
}
function wake() { retry = 0; net(T.connecting); connect(); }

function enter(msg) {
  wanted = msg;
  busy = true;
  net(T.entering);
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
  else connect();
}
function send(a, args = {}) {
  if (ws?.readyState !== 1) return toast(T.noConn);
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
    wanted = { t: "resume", code, token: wanted.token, profile: store.get("chave") };
    history.replaceState(null, "", `?sala=${code}`);
    retry = 0;
    busy = false;
    seated = true;
    net("");
    setWins(msg.wins);
  } else if (msg.t === "me") {
    for (const item of setWins(msg.wins) ?? []) toast(T.gearNew(item.name[document.documentElement.lang.slice(0, 2)]));
    if (dlg.open && dlg.dataset.kind === "fim") put("#endwins", T.wins(wins));
  } else if (msg.t === "state") {
    update(msg.s);
  } else if (msg.t === "bye") {
    goHome();
  } else if (msg.t === "err") {
    net("");
    turn.cancel();
    const wasResume = wanted?.t === "resume";
    if (msg.code === "gone" && wasResume) { goHome(); toast(T.err[msg.key] ?? T.err.server); }
    else if (wasResume && !seated) ws?.close(); // falha passageira: tenta de novo
    else {
      if (wanted && !wasResume) { wanted = null; busy = false; ws?.close(); }
      toast(T.err[msg.key] ?? T.err.server);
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
  turn.close(true);
  history.replaceState(null, "", location.pathname);
  net("");
  ws?.close();
  render();
}

// ================= estado =================
const me = () => S.players.find((p) => p.id === S.me);
const who = (id) => S.players.find((p) => p.id === id);
const name = (id) => (id === S.me ? T.you : esc(who(id)?.name ?? T.someone));
const setTitle = () => { document.title = S && myTurn() ? T.yourTurnTitle : T.title; };
const myTurn = () => S.phase === "play" && S.turnId === S.me;
const canPlay = () => S.phase === "play" && !me().out;

function update(next) {
  const before = S;
  S = next;
  if (!before || before.game !== S.game || before.phase !== S.phase) {
    pick = null;
    if (before && dlg.open && !["regras", "tutorial"].includes(dlg.dataset.kind)) dlg.close();
    if (!before || before.phase !== S.phase) scrollTo(0, 0);
    if (!before || before.game !== S.game) shownLog = before ? 0 : S.log.at(-1)?.id ?? 0;
  }
  if (pick && (!myTurn() || S.step !== "ask" || !S.table.includes(pick.n))) pick = null;
  const landed = S.lastRevealed, choosing = myTurn() && S.step === "reveal";
  if (turn.isOpen && myTurn() && S.step === "ask" && landed && !turn.busy) land(landed);
  else if (turn.isOpen && !turn.busy && !choosing) turn.close();
  else if (choosing) turn.cancel();
  render();
  // Só abre sozinha quando a vez começa; depois, a pessoa abre pelo botão.
  if (choosing && !(before && before.game === S.game && before.turnId === S.me && before.step === "reveal")) turn.open(S.supply);
  if (S.phase === "lobby" && !before) offerTutorial();
  for (const entry of S.log) if (entry.id > shownLog) announce(entry);
  shownLog = S.log.at(-1)?.id ?? 0;
  if (myTurn() && !(before && before.turnId === S.me && before.phase === "play")) {
    sound("turn");
    navigator.vibrate?.(60);
  }
  setTitle();
  if (S.phase === "over" && before?.phase === "play") setTimeout(openEnd, 700);
}

async function land(n) {
  flying = n;
  const target = () => { const r = $(`#table [data-tile="${n}"] svg`)?.getBoundingClientRect(); return r && { x: r.left, y: r.top, w: r.width }; };
  target.area = () => $("#center")?.getBoundingClientRect();
  render();
  $("#center")?.scrollIntoView({ block: "center", behavior: "instant" });
  await turn.reveal(colorOf(n), n, target);
  flying = 0;
  if (S?.phase === "play") render();
}

const show = (sel) => $(sel)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

function announce(e) {
  if (e.t === "reveal") sound("pop");
  // Leva o olhar para onde a coisa aconteceu, sem roubar a rolagem dos outros.
  if (e.p === S.me && (e.t === "pos" || e.t === "cmp")) show("#mine");
  if (e.t === "pos") sound("pop");
  if (e.t === "cmp") sound(e.same ? "yes" : "no");
  if (e.t === "wrong") { sound("no"); toast(T.toastWrong(name(e.p), e.p === S.me)); }
  if (e.t === "left") toast(T.toastLeft(name(e.p), e.p === S.me));
  if (e.t === "win") sound("win");
}

function describe(e) {
  const mine = e.p === S.me, p = `<b>${name(e.p)}</b>`;
  if (e.t === "start") return T.logStart(p, mine);
  if (e.t === "reveal") return T.logReveal(p, mine, chip(e.n));
  if (e.t === "pos") return T.logPos(p, mine, name(e.by), e.by === S.me, chip(e.n), `<b>${T.place(e.slot)}</b>`);
  if (e.t === "cmp") return T.logCmp(p, mine, name(e.by), e.by === S.me, chip(e.n), e.slot + 1, T.colors[e.c], `<b class="${e.same ? "yes" : "no"}">${e.same ? T.yes : T.no}</b>`);
  if (e.t === "wrong") return T.logWrong(p, mine, e.nums.join(", "), (w) => `<b class="no">${w}</b>`);
  if (e.t === "left") return T.toastLeft(p, mine);
  if (e.t === "skip") return T.logSkip(p, mine);
  if (e.t === "win") return e.p ? T.logWin(p, mine) : T.ended;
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
  const view = `${kind}:${document.documentElement.lang}`;
  if (app.dataset.view === view) return;
  app.dataset.view = view;
  app.innerHTML = html;
}

function render() {
  if (!S) return renderHome();
  if (S.phase === "lobby") return renderLobby();
  renderGame();
}

const langs = () => `<div class="langs" role="group" aria-label="${T.langLabel}">${Object.keys(LANGS).map((l) => `<button type="button" data-do="lang" data-lang="${l}" lang="${l}" aria-pressed="${T === LANGS[l]}">${LANG_NAMES[l]}</button>`).join("")}</div>`;

const avatars = () => `<div class="avatars" role="radiogroup" aria-label="${T.chooseAvatar}">${[0, 1, 2, 3, 4].map((c) => `<button type="button" role="radio" data-do="avatar" data-c="${c}" aria-checked="${look.avatar === c}" aria-label="${T.colors[c]}">${jelly(c, 0, { gear: look.gear })}</button>`).join("")}</div>`;
const badge = (p) => (p.look.rookie ? '<span class="rookie">Rookie</span>' : "");
const portrait = (p) => `<span class="ava">${jelly(p.look.avatar, 0, { gear: p.look.gear, label: "" })}</span>`;

function renderHome() {
  app.dataset.view = "";
  const invited = code.length === 4;
  frame("home", `<section class="home">
    <h1>Gelecos</h1>${langs()}
    <p class="lead">${T.lead}</p>
    <form id="form" class="card">
      <span class="label">${T.chooseAvatar}</span><div id="avatars">${avatars()}</div>
      <label for="nome">${T.yourName}</label>
      <input id="nome" maxlength="14" autocomplete="nickname" enterkeyhint="go" required value="${esc(store.get("nome") ?? "")}">
      ${invited ? "" : `<button class="btn big" name="how" value="create">${T.create}</button><div class="or"><span>${T.or}</span></div>`}
      <label for="codigo">${T.roomCode}</label>
      <div class="row"><input id="codigo" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(code)}">
      <button class="btn ${invited ? "big" : "alt"}" name="how" value="join">${T.join}</button></div>
      ${invited ? `<button type="button" class="link" data-do="nocode">${T.createOther}</button>` : ""}
    </form>
    <button class="link" data-do="tutorial">${T.how}</button>
  </section>`);
}

/** Personalização; aparece na sala e, durante a partida, pelo menu. */
function corner() {
  const stuck = S?.phase === "play" && me().look.rookie && !me().out;
  const lang = document.documentElement.lang.slice(0, 2);
  return `<div class="corner"><span class="label">${T.chooseAvatar}</span>${avatars()}
    <span class="label">${T.wallTitle}</span><div class="walls" role="radiogroup" aria-label="${T.wallTitle}">${WALLS.map((w, i) => `<button type="button" role="radio" class="wall w-${w}" data-do="wall" data-w="${w}" aria-checked="${look.wall === w}" aria-label="${T.walls[i]}" title="${T.walls[i]}"></button>`).join("")}</div>
    <span class="label">${T.gearTitle} <small>${T.wins(wins)}</small></span>${ITEMS.length
      ? `<div class="gear">${ITEMS.map((item) => { const free = unlocked(item, wins), on = look.gear[item.slot] === item.id; return `<button type="button" data-do="gear" data-id="${item.id}" aria-pressed="${on}" ${free ? "" : "disabled"}>${jelly(look.avatar, 0, { gear: { [item.slot]: item.id }, label: "" })}<b>${item.name[lang]}</b>${free ? "" : `<small>${T.gearLock(item.wins)}</small>`}</button>`; }).join("")}</div>`
      : `<p class="hint">${T.gearSoon}</p>`}
    <label class="switch"><input type="checkbox" data-rookie ${look.rookie || stuck ? "checked" : ""} ${stuck ? "disabled" : ""}><span><b>${T.rookie}</b><small>${T.rookieInfo}${stuck ? ` ${T.rookieLocked}` : ""}</small></span></label></div>`;
}
function refreshCorner() {
  put("#avatars", avatars());
  for (const el of document.querySelectorAll(".cornerBox")) { el._html = ""; el.innerHTML = corner(); }
}

const inviteUrl = () => `${location.origin}${location.pathname}?sala=${S.code}`;
function qrSvg(text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let path = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c + 4} ${r + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="${T.qr}"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#2a1c4a" d="${path}"/></svg>`;
}
const invite = () => `<div class="invite">${qrSvg(inviteUrl())}<div><p>${T.roomCode}</p><strong class="bigcode">${S.code}</strong>
  <button class="btn small alt" data-do="share">${navigator.share ? T.sendInvite : T.copyLink}</button></div></div>`;

function renderLobby() {
  frame("lobby", `<section class="lobby"><header class="bar"><span class="logo">Gelecos</span><span class="sp"></span><button class="link" data-do="rules">${T.how}</button><button class="link" data-do="leave">${T.leave}</button></header>
    <div class="side"><h2>${T.invite}</h2><div id="inv" class="card"></div><h2 id="count"></h2><ul id="people"></ul><div id="go"></div></div>
    <div class="side"><h2>${T.myCorner}</h2><div class="card"><div class="cornerBox">${corner()}</div><p class="hint">${T.everyone}</p></div></div></section>`);
  const host = S.hostId === S.me, n = S.players.length;
  put("#inv", invite() + `<p class="hint">${T.scan}</p>`);
  put("#count", T.inRoom(n));
  put("#people", S.players.map((p) => `<li class="card w-${p.look.wall}">${portrait(p)}<span class="who"><b>${esc(p.name)}</b>${p.id === S.me ? ` ${T.youTag}` : ""} ${badge(p)}<small>${p.online ? (p.id === S.hostId ? T.madeRoom : T.ready) : T.offline}</small></span>
    ${host && p.id !== S.me ? `<button class="link" data-do="kick" data-id="${p.id}" aria-label="${T.removeWho(esc(p.name))}">${T.remove}</button>` : ""}</li>`).join(""));
  const starter = S.starterId ? who(S.starterId) : null;
  put("#go", (host ? `<label for="starter">${T.whoStarts} <small>${T.youngest}</small></label><select id="starter"><option value="0">${T.draw}</option>${S.players.map((p) => `<option value="${p.id}" ${p.id === S.starterId ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>` : "")
    + (host || !who(S.hostId)?.online
      ? `<button class="btn big" data-do="start" ${n < 2 ? "disabled" : ""}>${n < 2 ? T.waitMore : T.start}</button>`
      : `<p class="wait">${T.waitHost(name(S.hostId))} ${starter ? T.opener(name(starter.id), starter.id === S.me) : ""}</p>`));
}

/** A mesinha de cada pessoa: gelecos em cima da estante, dicas penduradas embaixo. */
function stand(p, mine) {
  const target = mine && pick?.cmp, seats = [], hints = [];
  for (let i = 0; i < 6; i++) {
    seats.push("<i></i>");
    hints.push(`<div>${p.slots[i].map((n) => chip(n)).join("")}</div>`);
    if (i === 5) break;
    const t = p.tiles[i];
    const body = jelly(t.c, t.n, { gear: p.look.gear, cls: S.phase === "over" && S.winnerId === p.id ? "party" : "", label: t.n ? undefined : T.mineLabel(i + 1, T.colors[t.c]) });
    seats.push(target ? `<button class="tap" data-do="cmp" data-slot="${i}">${body}</button>` : `<div>${body}</div>`);
    hints.push(`<div>${p.cmp[i].map((h) => chip(h.n, `<em>${h.same ? "=" : "≠"}</em>`, h.same ? "same" : "diff")).join("")}</div>`);
  }
  const any = p.slots.some((l) => l.length) || p.cmp.some((l) => l.length);
  return `<article class="stand ${mine ? "mine" : ""} ${S.turnId === p.id ? "turn" : ""} ${p.out || p.left ? "gone" : ""}">
    <h3>${portrait(p)}<span>${mine ? T.yours : esc(p.name)}</span>${badge(p)}<small>${mine ? (p.out ? T.outSee : S.phase === "over" || p.look.rookie ? "" : T.order) : status(p)}</small></h3>
    <div class="scene w-${p.look.wall}"><div class="seats ${target ? "choose" : ""}">${seats.join("")}</div></div>
    <div class="shelf" aria-hidden="true"><b>−</b><b>+</b></div>
    ${any ? `<div class="hints">${hints.join("")}</div>` : mine ? `<p class="hint empty">${T.hintsHere}</p>` : ""}</article>`;
}

function renderGame() {
  frame("game", `<div class="game">
    <header class="bar"><span class="logo">Gelecos</span><button class="pill" data-do="invite" id="codepill"></button><span class="sp"></span>
      <button class="quiet" data-do="declare" id="know">${T.shout}</button><button class="pill" data-do="menu">${T.menu}</button></header>
    <div class="cols" id="cols"><section id="others" aria-label="${T.others}"></section>
      <section id="center" aria-label="${T.center}"><div id="event" aria-live="polite"></div><h3>${T.openTable}</h3><div id="table"></div><div id="piles"></div></section>
      <section id="mine" aria-label="${T.yours}"></section>
      <div id="dock"></div>
      <section id="board" aria-label="${T.board}"></section></div></div>`);
  put("#codepill", T.room(S.code));
  $("#know").hidden = !canPlay();

  const at = S.players.findIndex((p) => p.id === S.me);
  const others = S.players.map((_, i) => S.players[(at + i) % S.players.length]).slice(1);
  $("#cols").dataset.n = others.length;
  put("#others", others.map((p) => stand(p)).join(""));

  const last = S.log.filter((e) => e.t !== "reveal" || e === S.log.at(-1)).at(-1);
  put("#event", `${S.phase === "play" && S.turnId && !myTurn() && S.step !== "final" ? `<span class="now">${T.turnOf(`<b>${name(S.turnId)}</b>`)}</span>` : ""}<span>${last ? describe(last) : ""}</span>`);
  const choosing = myTurn() && S.step === "ask";
  put("#table", S.table.map((n) => {
    const j = jelly(colorOf(n), n, { cls: n === flying ? "ghost" : n === S.lastRevealed && S.turnId !== S.me ? "new" : "" });
    return choosing ? `<button class="tap ${pick?.n === n ? "on" : ""}" data-do="tile" data-n="${n}" data-tile="${n}" aria-pressed="${pick?.n === n}">${j}</button>` : `<div data-tile="${n}">${j}</div>`;
  }).join("") || `<p class="hint">${T.noTable}</p>`);
  put("#piles", `<span>${T.reserve}</span>${S.supply.map((q, c) => `<span class="pile c${c}" aria-label="${T.pile(q, T.colors[c])}">${q}</span>`).join("")}`);
  put("#mine", stand(me(), true));
  renderBoard();
  renderDock();
  (window.requestIdleCallback ?? setTimeout)(() => turn.warm());
}

function status(p) {
  if (p.left) return T.left;
  if (S.phase === "over") return p.id === S.winnerId ? T.won : p.out ? T.wrong : "";
  if (p.out) return T.wrongOut;
  if (!p.online) return T.offline;
  return S.turnId === p.id ? T.playing : "";
}

function renderBoard() {
  if (!$("#board")) return;
  const n = notes(), m = me(), tiles = m.tiles, help = m.look.rookie && S.phase === "play" && !m.out;
  const open = help ? candidates({ tiles, slots: m.slots, cmp: m.cmp, seen: visibleNumbers() }).flat() : null;
  const auto = (v) => open && !open.includes(v);
  const cell = (v) => `<button class="cell c${colorOf(v)} ${n.x.includes(v) ? "x" : auto(v) ? "auto" : ""}" data-do="cross" data-n="${v}" aria-pressed="${n.x.includes(v)}" aria-label="${v}, ${T.dots(dotsOf(v))}${n.x.includes(v) ? `, ${T.crossed}` : auto(v) ? `, ${T.autoOut}` : ""}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></button>`;
  put("#board", `<div class="card board"><h3><span>${T.board}</span><small>${T.onlyYou}</small></h3>
    <div class="boxes"><span aria-hidden="true">−</span>${tiles.map((t, i) => `<select class="box c${t.c}" data-box="${i}" aria-label="${T.boxLabel(i + 1, T.colors[t.c])}">${options(t.c, n.box[i], n.x, auto)}</select>`).join("")}<span aria-hidden="true">+</span></div>
    <div class="grid">${T.colors.map((_, c) => Array.from({ length: 12 }, (_, k) => cell(k * 5 + c + 1)).join("")).join("")}</div>${help ? `<p class="hint">${T.rookieBoard}</p>` : ""}
    <div class="row tools"><button class="btn small alt" data-do="seen">${T.crossSeen}</button><button class="link" data-do="wipe">${T.clear}</button></div></div>`);
}
const options = (c, value, crossed, auto = () => false) => `<option value="0">?</option>${Array.from({ length: 12 }, (_, k) => k * 5 + c + 1).map((v) => `<option value="${v}" ${v === value ? "selected" : ""}>${v}${crossed.includes(v) || auto(v) ? " ✕" : ""}</option>`).join("")}`;

function renderDock() {
  let html = "";
  if (S.phase === "over") {
    html = `<p><b>${S.winnerId ? T.logWin(name(S.winnerId), S.winnerId === S.me) : T.ended}</b></p><div class="acts"><button class="btn" data-do="again">${T.again}</button></div>`;
  } else if (S.step === "final") {
    html = `<p>${T.noMore}</p>`;
  } else if (!myTurn()) {
    if (S.canSkip) html = `<p>${T.turnOf(`<b>${name(S.turnId)}</b>`)}</p><div class="acts"><button class="btn small alt" data-do="skip">${T.skip}</button></div>`;
  } else if (S.step === "reveal") {
    html = `<p><b>${T.yourTurn}</b></p><div class="acts"><button class="btn" data-do="openturn">${T.pickNow}</button></div>`;
  } else if (S.step === "ask" && !pick) {
    html = `<p>${T.pickOne}</p>`;
  } else {
    const to = S.neighbors.length > 1
      ? `<span class="seg" role="group" aria-label="${T.askTo}">${S.neighbors.map((id) => `<button data-do="by" data-id="${id}" aria-pressed="${pick.by === id}">${name(id)}</button>`).join("")}</span>` : "";
    html = pick.cmp
      ? `<p>${T.sameAs(chip(pick.n))}</p><div class="acts five">${me().tiles.map((t, i) => `<button class="tap" data-do="cmp" data-slot="${i}" aria-label="${T.cmpLabel(i + 1, T.colors[t.c])}">${jelly(t.c, 0, { gear: me().look.gear })}</button>`).join("")}</div><button class="link" data-do="back">${T.back}</button>`
      : `<p>${T.askWith(chip(pick.n), to || `<b>${name(pick.by)}</b>`)}</p><div class="acts"><button class="btn" data-do="pos">${T.pos}<small>${T.posSub}</small></button><button class="btn" data-do="tocmp">${T.cmp}<small>${T.cmpSub}</small></button></div>`;
  }
  put("#dock", html);
  $("#dock").hidden = !html;
  $("#cols").classList.toggle("acting", Boolean(html));
}

// ================= janelas =================
function open(kind, html) {
  dlg.dataset.kind = kind;
  document.body.append($("#toast"));
  dlg.innerHTML = html;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
const closeBtn = () => `<button class="btn small alt" data-do="close">${T.close}</button>`;

function openDeclare() {
  const n = notes();
  open("declarar", `<h2>${T.guessTitle}</h2><p>${T.guessWarn}</p>
    <div class="boxes">${me().tiles.map((t, i) => `<select class="box c${t.c}" data-guess="${i}" aria-label="${T.guessLabel(i + 1, T.colors[t.c])}">${options(t.c, n.box[i], n.x)}</select>`).join("")}</div>
    <p id="dwarn" class="no" role="alert"></p>
    <div class="row"><button class="btn" data-do="shout">${T.declare}</button><button class="link" data-do="close">${T.think}</button></div>`);
}
function submitGuess() {
  const nums = [...dlg.querySelectorAll("[data-guess]")].map((s) => Number(s.value));
  const warn = $("#dwarn");
  if (nums.some((n) => !n)) return void (warn.textContent = T.allFive);
  if (nums.some((n, i) => i && n <= nums[i - 1])) return void (warn.textContent = T.growing);
  dlg.close();
  send("declare", { nums });
}
function openEnd() {
  if (S?.phase !== "over") return;
  const w = who(S.winnerId);
  const mine = S.winnerId === S.me;
  open("fim", `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i class="c${i % 5}" style="left:${(i * 37) % 100}%;animation-delay:${(i % 9) * 0.13}s"></i>`).join("")}</div>
    <h2>${w ? (mine ? T.youWon : T.logWin(esc(w.name))) : T.ended}</h2>
    ${w ? `<p>${S.winReason === "exact" ? T.exact : T.last}</p><div class="parade">${w.tiles.map((t) => jelly(t.c, t.n, { cls: "party", gear: w.look.gear })).join("")}</div>` : ""}
    <p class="hint" id="endwins">${T.wins(wins)}</p>
    <div class="row"><button class="btn" data-do="again">${T.again}</button><button class="link" data-do="close">${T.seeTable}</button></div>`);
}
function openRules() {
  const grid = `<div class="grid mini">${T.colors.map((_, c) => Array.from({ length: 12 }, (_, k) => k * 5 + c + 1).map((v) => `<span class="cell c${c}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></span>`).join("")).join("")}</div>`;
  open("regras", langs() + T.help(grid) + `<div class="row">${closeBtn()}<button class="link" data-do="tutorial">${T.tutorial}</button></div>`);
}

// ---------- tutorial ----------
let step = 0, offered = false;
const TUT_ART = [
  () => `<div class="demo flip"><div>${jelly(1)}</div><div>${jelly(1, 37)}</div></div>`,
  () => `<div class="demo">${[0, 2, 3].map((c) => jelly(c)).join("")}<b>→</b>${jelly(0, 31, { cls: "party" })}</div>`,
  () => `<div class="demo">${jelly(2)}${chip(28)}${jelly(4)}<b class="gap"></b>${jelly(3)}${chip(19, "<em>=</em>", "same")}</div>`,
  () => `<div class="demo cells">${[3, 8, 13, 18, 23].map((v, i) => `<span class="cell c2 ${i === 2 ? "" : "x"}"><b>${v}</b><i>${"•".repeat(dotsOf(v))}</i></span>`).join("")}</div>`,
];
function openTutorial() {
  const [title, text] = T.tut[step], last = step === T.tut.length - 1;
  open("tutorial", `<small class="steps">${T.stepOf(step + 1, T.tut.length)}</small>${TUT_ART[step]()}<h2>${title}</h2><p>${text}</p>
    ${last && S?.phase !== "play" ? `<label class="switch"><input type="checkbox" data-rookie ${look.rookie ? "checked" : ""}><span><b>${T.rookie}</b><small>${T.rookieInfo}</small></span></label>` : ""}
    <div class="row">${step ? `<button class="link" data-do="tutprev">${T.prev}</button>` : `<button class="link" data-do="close">${T.skipTut}</button>`}<span class="sp"></span><button class="btn" data-do="${last ? "close" : "tutnext"}">${last ? T.letsGo : T.next}</button></div>
    <label class="check"><input type="checkbox" id="nomore" ${store.get("semtutorial") ? "checked" : ""}> ${T.dontShow}</label>`);
}
function offerTutorial() {
  if (offered || store.get("semtutorial") || dlg.open) return;
  offered = true;
  step = 0;
  openTutorial();
}
const openCorner = () => open("cantinho", `<h2>${T.myCorner}</h2><div class="cornerBox">${corner()}</div><p class="hint">${T.everyone}</p>${closeBtn()}`);
const openMenu = () => open("menu", `<h2>${T.menu}</h2><div class="menu">${[["corner", T.myCorner], ["rules", T.rules], ["tutorial", T.tutorial], ["history", T.moves], ["mute", muted ? T.soundOff : T.soundOn], ["leave", T.leave]].map(([a, t]) => `<button data-do="${a}">${t}</button>`).join("")}</div>${closeBtn()}`);
const openHistory = () => open("jogadas", `<h2>${T.moves}</h2><ol class="hist">${S.log.slice().reverse().map((e) => `<li>${describe(e)}</li>`).join("")}</ol>${closeBtn()}`);
function confirmBox(text, yes, action) {
  open("confirmar", `<h2>${text}</h2><div class="row"><button class="btn" data-do="yes">${yes}</button><button class="link" data-do="close">${T.cancel}</button></div>`);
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
    if (navigator.share) return await navigator.share({ title: "Gelecos", text: T.shareText(S.code), url });
    await navigator.clipboard.writeText(url);
    toast(T.copied);
  } catch (err) {
    if (err.name !== "AbortError") toast(T.sendThis(esc(url)));
  }
}

// ================= toques =================
const DO = {
  lang(d) {
    store.set("idioma", d.lang);
    if ($("#nome")) store.set("nome", $("#nome").value);
    if ($("#codigo")) code = cleanCode($("#codigo").value);
    setLang(d.lang);
    render();
    if (dlg.open) openRules();
  },
  rules: openRules, history: openHistory, share, wake,
  close: () => dlg.close(),
  nocode() { code = ""; history.replaceState(null, "", location.pathname); renderHome(); },
  invite: () => open("convite", `<h2>${T.room(S.code)}</h2>${invite()}<p class="hint">${T.comeBack}</p>${closeBtn()}`),
  mute() { muted = !muted; store.set("mudo", muted); openMenu(); sound("pop"); },
  menu: openMenu, corner: openCorner,
  tutorial() { step = 0; openTutorial(); },
  tutnext() { step++; openTutorial(); },
  tutprev() { step--; openTutorial(); },
  avatar(d) { setLook({ avatar: Number(d.c) }); refreshCorner(); },
  wall(d) { setLook({ wall: d.w }); refreshCorner(); },
  gear(d) {
    const { slot, id } = itemById(d.id), gear = { ...look.gear, [slot]: id };
    if (look.gear[slot] === id) delete gear[slot];
    setLook({ gear });
    refreshCorner();
  },
  openturn: () => turn.open(S.supply),
  peek: () => turn.close(),
  leave: () => confirmBox(S.phase === "play" && !me().out ? T.leaveGame : T.leaveRoom, T.leave, () => {
    if (ws?.readyState === 1) send("leave"); else goHome();
  }),
  yes() { dlg.close(); confirmBox.action?.(); },
  start: () => send("start"),
  kick: (d) => send("kick", { id: Number(d.id) }),
  again() { if (dlg.open) dlg.close(); if (S.phase === "over") send("again"); },
  skip: () => send("skip"),
  reveal(d) {
    if (ws?.readyState !== 1) return toast(T.noConn);
    if (turn.choose(Number(d.c))) send("reveal", { color: Number(d.c) });
  },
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
  wipe: () => confirmBox(T.wipe, T.clear, () => saveNotes({ x: [], box: [0, 0, 0, 0, 0] })),
  declare: openDeclare, shout: submitGuess,
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (el && !el.disabled) DO[el.dataset.do]?.(el.dataset);
  else if (e.target === dlg) dlg.close();
});
document.addEventListener("change", (e) => {
  const { box, guess } = e.target.dataset;
  if ("rookie" in e.target.dataset) { setLook({ rookie: e.target.checked }); if (dlg.dataset.kind !== "cantinho") refreshCorner(); }
  if (e.target.id === "nomore") store.set("semtutorial", e.target.checked);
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
  if (e.submitter?.value === "create") return enter({ t: "create", name: nome, token: newToken(), profile: store.get("chave"), look });
  if (typed.length < 4) { toast(T.codeLen); return $("#codigo").focus(); }
  enter({ t: "join", code: typed, name: nome, token: store.get(`sala:${typed}`) ?? newToken(), profile: store.get("chave"), look });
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
setLang(LANGS[store.get("idioma")] ? store.get("idioma") : detect());
renderHome();
{
  const back = code || (store.get("ultima") ?? "");
  const token = back && store.get(`sala:${back}`);
  if (token) { code = back; enter({ t: "resume", code, token, profile: store.get("chave") }); }
}
