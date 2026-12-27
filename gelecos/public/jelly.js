// Os gelecos na mesa: corpo pré-renderizado em 3D (img/) e rosto, número e acessórios em SVG animado.
import { SLOTS, itemById } from "./gear.js";
import { T } from "./i18n.js";

export const colorOf = (n) => (n - 1) % 5;
export const dotsOf = (n) => (Math.floor((n - 1) / 5) % 3) + 1;

const eye = (x, y, r, pupil = 0.55, ry = r) =>
  `<g class="eye"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="#fff"/><g class="pupil"><circle cx="${x}" cy="${y + r * 0.05}" r="${r * pupil}" fill="#2a1c4a"/><circle cx="${x + r * 0.2}" cy="${y - r * 0.22}" r="${r * 0.18}" fill="#fff"/></g></g>`;

// Cada cor tem olhos próprios, iguais aos do modelo 3D (gel3d.js).
const EYES = [
  eye(50, 53, 16, 0.5),
  `<path class="lash" d="M29 43.5l-2.6-3.6M25.6 47l-3.8-2.6M24 51.6l-4.2-1.4M71 43.5l2.6-3.6M74.4 47l3.8-2.6M76 51.6l4.2-1.4"/>${eye(35.5, 55, 10.5, 0.62, 12.5)}${eye(64.5, 55, 10.5, 0.62, 12.5)}`,
  eye(36.5, 53, 13.5, 0.42) + eye(66, 57, 8, 0.6),
  `${eye(35.5, 57, 10)}${eye(64.5, 57, 10)}<path class="brow" d="M24 42L46 51M76 42L54 51"/>`,
  eye(30, 56, 7.6, 0.58) + eye(50, 51, 9.4, 0.58) + eye(70, 56, 7.6, 0.58),
];
const MOUTHS = [
  `<path class="mouth" d="M40 73Q50 83 60 73"/>`,
  `<ellipse class="mouth fill" cx="50" cy="77" rx="5" ry="3.6"/>`,
  `<ellipse class="mouth fill" cx="53" cy="78" rx="3.2" ry="4"/>`,
  `<path class="mouth" d="M40 81Q50 73 60 81"/><path d="M53.5 78h4l-2 5z" fill="#fff"/>`,
  `<ellipse class="mouth fill" cx="50" cy="76" rx="10.5" ry="6"/><ellipse cx="50" cy="80" rx="6.5" ry="2.8" fill="#ff6b80"/>`,
];

const dots = (n) => {
  const count = dotsOf(n);
  return Array.from({ length: count }, (_, i) => `<circle class="dot" cx="${50 + (i - (count - 1) / 2) * 17}" cy="93" r="5.8"/>`).join("");
};
const wear = (gear, c, back) => SLOTS.map((slot) => itemById(gear?.[slot])?.art(c, back) ?? "").join("");

/** c = cor; n = número nas costas (sem n, o geleco está de frente, escondendo o número). */
export function jelly(c, n, { cls = "", label, gear } = {}) {
  const seed = ((n ?? c * 13 + 7) * 37) % 60;
  const name = label ?? (n ? T.jellyBack(T.colors[c], n, T.dots(dotsOf(n))) : T.jellyFront(T.colors[c]));
  const inside = n
    ? `<g transform="translate(50 36) scale(.56) translate(-50 -54)">${EYES[c]}</g><text class="num" x="50" y="82">${n}</text>${dots(n)}`
    : `${EYES[c]}<ellipse class="cheek" cx="25" cy="72" rx="5.4" ry="3.6"/><ellipse class="cheek" cx="75" cy="72" rx="5.4" ry="3.6"/>${MOUTHS[c]}`;
  return `<svg class="jelly ${cls}" style="--d:-${(seed / 10).toFixed(1)}s" viewBox="0 0 100 114" role="img" aria-label="${name}">
<ellipse class="shadow" cx="50" cy="104" rx="37" ry="6"/><g class="hop"><g class="bod"><image href="img/geleco${c}.webp" width="100" height="114"/>${inside}${wear(gear, c, Boolean(n))}</g></g></svg>`;
}

/** Ficha pequena usada nas dicas. */
export const chip = (n, extra = "", cls = "") =>
  `<span class="chip c${colorOf(n)} ${cls}"><b>${n}</b><i>${"•".repeat(dotsOf(n))}</i>${extra}</span>`;
