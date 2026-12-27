// Tela cheia do começo do turno: os gelecos da reserva em 3D, vivos.
// Escolhido um, ele vira de costas, mostra o número e voa para o centro da mesa.
import { T } from "./i18n.js";
import { dotsOf, jelly } from "./jelly.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const spring = (t) => 1 - Math.cos(t * 9) * Math.exp(-t * 6);
const clamp = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class TurnScreen {
  constructor(root, app) {
    Object.assign(this, { root, app, stage: undefined, state: "closed", chosen: null });
    this.canvas = root.querySelector("canvas");
    addEventListener("resize", () => { if (this.isOpen) this.stage?.resize(); });
  }

  get isOpen() { return this.state !== "closed"; }
  get busy() { return this.state === "show"; }

  /** Monta os modelos com antecedência, para a primeira abertura não engasgar. */
  async warm() {
    if (this.stage !== undefined) return;
    this.stage = null;
    try {
      const { createStage } = await import("./gel3d.js");
      this.stage = createStage(this.canvas);
    } catch (err) { console.warn("Sem 3D, usando 2D:", err); }
  }

  async open(supply) {
    if (this.isOpen) return;
    this.state = "idle";
    this.chosen = null;
    await this.warm();
    if (this.state !== "idle") return; // fechou enquanto carregava
    if (this.stage?.lost) this.stage = null;
    this.root.querySelector(".inside").innerHTML = `<h2 id="turnTitle" tabindex="-1">${T.yourTurn}</h2><p>${T.chooseReveal}</p>
      <div class="picks">${supply.map((q, c) => `<button data-do="reveal" data-c="${c}" ${q ? "" : "disabled"} aria-label="${T.revealLabel(T.colors[c], q)}">${jelly(c)}<span>${T.leftCount(q)}</span></button>`).join("")}</div>
      <button class="btn alt peek" data-do="peek">${T.seeBoard}</button>`;
    this.root.className = this.stage ? "in three" : "in";
    this.root.hidden = false;
    this.app.inert = true;
    document.body.classList.add("locked");
    this.boxes = [...this.root.querySelectorAll(".picks svg")];
    this.root.querySelector("h2").focus({ preventScroll: true });
    this.began = performance.now();
    if (this.stage) { this.stage.resize(); this.#loop(); }
  }

  choose(c) {
    if (this.state !== "idle") return false;
    this.state = "wait";
    this.chosen = c;
    this.chosenAt = performance.now();
    this.root.classList.add("picked");
    this.boxes[c].closest("button").classList.add("on");
    return true;
  }
  /** O servidor não aceitou ou a conexão caiu: pode escolher de novo. */
  cancel() {
    if (this.state !== "wait") return;
    this.state = "idle";
    this.chosen = null;
    this.root.classList.remove("picked");
    this.root.querySelector(".on")?.classList.remove("on");
  }

  /** Mostra o número e leva o geleco até `target()`, o lugar dele no centro. */
  async reveal(c, n, target) {
    if (!this.isOpen || this.busy) return;
    this.state = "show";
    this.chosen = c;
    this.root.classList.add("picked", "show");
    const title = this.root.querySelector("h2");
    title.textContent = n;
    title.setAttribute("aria-label", T.jellyBack(T.colors[c], n, T.dots(dotsOf(n))));
    this.root.querySelector("p").innerHTML = "&nbsp;";
    if (calm.matches) await this.#still(c, n);
    else if (this.stage && !this.stage.lost) await this.#fly3d(c, n, target);
    else await this.#fly2d(c, n, target);
    this.close(true);
  }

  async close(now = false) {
    if (!this.isOpen) return;
    this.state = "closed";
    cancelAnimationFrame(this.frame);
    this.app.inert = false;
    document.body.classList.remove("locked");
    if (!now && !calm.matches) {
      this.stage?.clear();
      this.root.classList.add("out");
      await wait(260);
      if (this.isOpen) return;
    }
    this.root.hidden = true;
    this.root.className = "";
    this.stage?.clear();
  }

  // ---------- 3D ----------
  #box(c) { const r = this.boxes[c].getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; }

  #pose(c, t) {
    const s = t / 1000, b = (s * 0.31 + c * 0.37) % 1, hop = ((s + c * 2.3) % 11) / 0.9;
    const jump = hop < 1 && !calm.matches ? Math.sin(hop * Math.PI) : 0, squash = hop < 1.25 ? Math.sin(hop * Math.PI * 2) * 0.07 : 0;
    const breath = Math.sin(s * 1.5 + c * 1.3) * 0.022;
    return {
      c, phase: s * 1.5 + c * 2, lift: jump * 0.13,
      turn: Math.sin(s * 0.55 + c * 1.9) * 0.42, lean: Math.sin(s * 0.8 + c) * 0.42,
      tall: 1 + breath + squash, wide: 1 - breath * 0.7 - squash * 0.6,
      blink: b > 0.965 ? 0.1 : 1, look: [Math.sin(s * 0.7 + c * 2.1) * 2, Math.sin(s * 0.43 + c) * 1.1],
    };
  }

  #draw(pose, box, scale = 1) {
    const w = box.w * scale;
    this.stage.draw({ ...pose, x: box.x + (box.w - w) / 2, y: box.y + (box.w - w) * 1.04 - pose.lift * w, w });
  }

  #loop() {
    const tick = (now) => {
      if (this.state !== "idle" && this.state !== "wait") return;
      if (this.stage.lost) { this.stage = null; this.root.classList.remove("three"); return; }
      const t = calm.matches ? 0 : now;
      this.stage.clear();
      for (let c = 0; c < 5; c++) {
        const pose = this.#pose(c, t), age = calm.matches ? 9 : (now - this.began) / 1000 - c * 0.07;
        let scale = age <= 0 ? 0.001 : spring(age);
        if (this.boxes[c].closest("button").disabled) pose.alpha = 0.22;
        if (this.state === "wait") {
          if (c === this.chosen) { const k = (now - this.chosenAt) / 1000; pose.lean = Math.sin(k * 26) * 0.5; pose.turn *= 1 - clamp(k * 5); scale *= 1 + 0.1 * clamp(k * 6); } else pose.alpha = (pose.alpha ?? 1) * 0.5;
        }
        this.#draw(pose, this.#box(c), scale);
      }
      this.frame = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(tick);
  }

  #fly3d(c, n, target) {
    this.stage.setNumber(n, dotsOf(n));
    const from = Array.from({ length: 5 }, (_, k) => this.#box(k)), start = performance.now(), SPIN = 1000, HOLD = 850, FLY = 720;
    const wide = Math.min(innerWidth * 0.62, innerHeight * 0.5, 340), mid = { x: (innerWidth - wide) / 2, y: innerHeight * 0.53 - wide * 0.57, w: wide };
    return new Promise((done) => {
      let flying = false;
      const safety = setTimeout(() => finish(), SPIN + HOLD + FLY + 1500); // aba escondida não deixa a tela presa
      const finish = () => { clearTimeout(safety); cancelAnimationFrame(this.frame); done(); };
      const tick = (now) => {
        if (this.state !== "show" || this.stage.lost) return finish();
        const t = now - start, a = ease(clamp(t / SPIN)), f = ease(clamp((t - SPIN - HOLD) / FLY));
        if (t >= SPIN + HOLD && !flying) { flying = true; this.#shrink(target); }
        this.stage.clear();
        for (let k = 0; k < 5; k++) if (k !== c && a < 1) this.#draw({ ...this.#pose(k, now), alpha: 0.5 * (1 - a) }, from[k], 1 - a * 0.4);
        const end = (f && target()) || mid, pose = this.#pose(c, now), land = clamp((t - SPIN) / 420);
        const box = f ? { x: lerp(mid.x, end.x, f), y: lerp(mid.y, end.y, f) - Math.sin(f * Math.PI) * 60, w: lerp(mid.w, end.w, f) } : { x: lerp(from[c].x, mid.x, a), y: lerp(from[c].y, mid.y, a), w: lerp(from[c].w, mid.w, a) };
        pose.lift = a < 1 ? Math.sin(a * Math.PI) * 0.22 : 0;
        const bounce = a < 1 ? 0 : Math.sin(land * Math.PI * 3) * 0.09 * (1 - land);
        this.#draw({ ...pose, turn: a * Math.PI * 3 + pose.turn * 0.22 * (1 - f), lean: pose.lean * 0.4, tall: pose.tall - bounce, wide: pose.wide + bounce * 0.8, blink: 1, number: clamp(a * 3) }, box);
        if (f >= 1) return finish();
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  // A tela inteira encolhe até virar o centro da mesa.
  #shrink(target) {
    const r = target.area();
    const bg = this.root.querySelector(".bg");
    this.root.classList.add("leaving");
    if (r) bg.animate([{ transform: "none", borderRadius: "0", opacity: 1 }, { transform: `translate(${r.left}px, ${r.top}px) scale(${r.width / innerWidth}, ${r.height / innerHeight})`, borderRadius: "60px", opacity: 0.15 }], { duration: 700, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" }).finished.then((anim) => setTimeout(() => anim.cancel(), 60), () => {});
  }

  // ---------- sem WebGL ou com menos movimento ----------
  async #still(c, n) {
    cancelAnimationFrame(this.frame);
    this.root.classList.remove("three");
    this.stage?.clear();
    const btn = this.boxes[c].closest("button"), big = this.#middle(btn);
    this.boxes[c].outerHTML = jelly(c, n);
    btn.style.transform = big;
    await wait(1300);
  }
  /** Transformação que leva o botão para o meio da tela, grande. */
  #middle(btn) {
    const r = btn.getBoundingClientRect();
    return `translate(${innerWidth / 2 - r.left - r.width / 2}px, ${innerHeight * 0.55 - r.top - r.height / 2}px) scale(${Math.min(2, (innerHeight * 0.6) / r.height)})`;
  }
  async #fly2d(c, n, target) {
    const btn = this.boxes[c].closest("button"), at = btn.getBoundingClientRect(), big = this.#middle(btn);
    await btn.animate([{ transform: "none" }, { transform: "scale(.02,1.25)" }], { duration: 260, easing: "ease-in" }).finished;
    btn.querySelector("svg").outerHTML = jelly(c, n);
    await btn.animate([{ transform: "scale(.02,1.25)" }, { transform: big }], { duration: 420, easing: "ease-out", fill: "forwards" }).finished;
    await wait(850);
    this.#shrink(target);
    const to = target();
    if (!to) return;
    const cx = to.x + to.w / 2 - (at.left + at.width / 2), cy = to.y + to.w * 0.57 - (at.top + at.height / 2);
    await btn.animate([{ transform: big }, { transform: `translate(${cx}px, ${cy}px) scale(${to.w / at.width})` }], { duration: 650, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" }).finished;
  }
}
