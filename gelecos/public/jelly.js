// Os gelecos: bonequinhos de gelatina desenhados em SVG.
export const COLORS = ["verde", "rosa", "azul", "vermelho", "laranja"];
export const colorOf = (n) => (n - 1) % 5;
export const dotsOf = (n) => (Math.floor((n - 1) / 5) % 3) + 1;

const BODY = "M13 97C6 62 12 22 50 22S94 62 87 97Q86 107 76 104Q67 99 58 104Q50 108 42 104Q33 99 24 104Q14 107 13 97Z";

// Cada cor tem uma silhueta própria, para ninguém depender só da cor.
const TOPS = [
  `<path class="top" d="M50 25V13"/><path class="topf" d="M50 14C40 14 35 8 34 1C44 1 50 6 50 14ZM50 14C60 14 65 8 66 1C56 1 50 6 50 14Z"/>`,
  `<circle class="topf" cx="25" cy="24" r="12"/><circle class="topf" cx="75" cy="24" r="12"/>`,
  `<path class="topf" d="M34 27C42 22 46 13 50 2C54 13 58 22 66 27Z"/>`,
  `<path class="topf" d="M20 37C13 26 14 14 19 6C24 17 32 21 38 25ZM80 37C87 26 86 14 81 6C76 17 68 21 62 25Z"/>`,
  `<path class="topf" d="M32 27C27 18 29 11 33 6C37 11 39 14 41 19C43 12 46 6 50 2C54 6 57 12 59 19C61 14 63 11 67 6C71 11 73 18 68 27Z"/>`,
];

const MOUTHS = [
  `<path class="mouth" d="M41 77Q50 85 59 77"/>`,
  `<path class="mouth fill" d="M43 75H57Q56 85 50 85T43 75Z"/>`,
  `<circle class="mouth fill" cx="50" cy="79" r="4.5"/>`,
  `<path class="mouth" d="M41 79Q46 74 50 79T59 78"/>`,
  `<path class="mouth fill" d="M38 74Q50 78 62 74Q59 88 50 88T38 74Z"/>`,
];

const eye = (x, y, r) =>
  `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><g class="pupil"><circle cx="${x}" cy="${y + r * 0.1}" r="${r * 0.56}" fill="#2a1c4a"/><circle cx="${x + r * 0.2}" cy="${y - r * 0.2}" r="${r * 0.2}" fill="#fff"/></g></g>`;

const dots = (n) => {
  const count = dotsOf(n);
  return Array.from({ length: count }, (_, i) => `<circle class="dot" cx="${50 + (i - (count - 1) / 2) * 16}" cy="90" r="5.4"/>`).join("");
};

/** c = cor; n = número nas costas (sem n, o geleco está de frente, escondendo o número). */
export function jelly(c, n, { cls = "", label } = {}) {
  const seed = (n ?? c * 13 + 7) * 37 % 60;
  const name = label ?? (n ? `Geleco ${COLORS[c]}, número ${n}, ${dotsOf(n)} ${dotsOf(n) > 1 ? "pontinhos" : "pontinho"}` : `Geleco ${COLORS[c]}, número escondido`);
  const inside = n
    ? `${eye(39, 36, 6.5)}${eye(61, 36, 6.5)}<text class="num" x="50" y="78">${n}</text>${dots(n)}`
    : `${eye(35, 56, 11)}${eye(65, 56, 11)}<ellipse class="cheek" cx="23" cy="73" rx="6" ry="4"/><ellipse class="cheek" cx="77" cy="73" rx="6" ry="4"/>${MOUTHS[c]}`;
  return `<svg class="jelly c${c} ${cls}" style="--d:-${(seed / 10).toFixed(1)}s" viewBox="0 0 100 114" role="img" aria-label="${name}">
<ellipse class="shadow" cx="50" cy="106" rx="36" ry="6"/><g class="hop"><g class="bod">${TOPS[c]}<path class="skin" d="${BODY}"/><path class="shine" d="M24 52C25 38 32 31 41 29"/><circle class="bubble" cx="80" cy="60" r="3"/><circle class="bubble" cx="19" cy="88" r="2.2"/>${inside}</g></g></svg>`;
}

/** Ficha pequena usada nas dicas. */
export const chip = (n, extra = "", cls = "") =>
  `<span class="chip c${colorOf(n)} ${cls}"><b>${n}</b><i>${"•".repeat(dotsOf(n))}</i>${extra}</span>`;
