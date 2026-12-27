// Ajudante do modo Rookie: o que já dá para eliminar, usando só o que a pessoa pode ver.
import { dotsOf } from "./jelly.js";

/**
 * tiles: cores da pessoa em ordem; slots: dicas de posição; cmp: dicas de comparação; seen: números à vista.
 * Devolve, para cada um dos 5 lugares, os números ainda possíveis.
 */
export function candidates({ tiles, slots, cmp, seen }) {
  const gone = new Set(seen);
  const lists = tiles.map((t, i) => {
    let low = 0, high = 61;
    slots.forEach((nums, at) => nums.forEach((n) => { if (at <= i) low = Math.max(low, n); else high = Math.min(high, n); }));
    return Array.from({ length: 12 }, (_, k) => k * 5 + t.c + 1)
      .filter((v) => v > low && v < high && !gone.has(v) && cmp[i].every((h) => (dotsOf(h.n) === dotsOf(v)) === h.same));
  });
  // A fila é crescente: cada número precisa caber entre algum vizinho menor e algum maior.
  for (let i = 1; i < 5; i++) { const least = Math.min(...lists[i - 1]); lists[i] = lists[i].filter((v) => v > least); }
  for (let i = 3; i >= 0; i--) { const most = Math.max(...lists[i + 1]); lists[i] = lists[i].filter((v) => v < most); }
  return lists;
}
