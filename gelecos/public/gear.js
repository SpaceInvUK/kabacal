// Personalização: usada pela tela E pelo servidor (que confere o que cada um pode usar).

export const WALLS = ["liso", "bolinhas", "listras", "nuvens", "estrelas", "ondas", "folhas", "xadrez"];

/** Lugares do corpo. Um acessório por lugar, desenhados nesta ordem. */
export const SLOTS = ["pes", "pescoco", "rosto", "cabeca"];

/**
 * Catálogo de acessórios. Para criar um, basta acrescentar aqui; o resto do jogo já funciona:
 * a tela mostra o cadeado, o servidor confere as vitórias e todos na sala veem o item.
 *
 *   {
 *     id: "oculos",                 // único e definitivo (fica gravado no perfil)
 *     slot: "rosto",                // um dos SLOTS
 *     wins: 3,                      // vitórias para desbloquear
 *     name: { pt: "Óculos", it: "Occhiali", en: "Glasses" },
 *     art: (c, back) => `<path .../>`,
 *   }
 *
 * `art` devolve SVG na caixa 100 x 114 do geleco: pés em y=104, topo da cabeça em y=22, centro x=50.
 * `c` é a cor (0 verde, 1 rosa, 2 azul, 3 vermelho, 4 laranja) porque os olhos mudam de lugar;
 * `back` é true quando o geleco está de costas (o número ocupa de y=46 a y=96: não cubra).
 */
export const ITEMS = [];

export const itemById = (id) => ITEMS.find((item) => item.id === id);
export const unlocked = (item, wins) => wins >= item.wins;

const choice = (v, list, fallback) => (list.includes(v) ? v : fallback);

/** Aceita só escolhas válidas e acessórios já desbloqueados. */
export function cleanLook(raw, wins = 0) {
  const look = raw && typeof raw === "object" ? raw : {}, gear = {};
  for (const slot of SLOTS) {
    const item = itemById(look.gear?.[slot]);
    if (item && item.slot === slot && unlocked(item, wins)) gear[slot] = item.id;
  }
  return {
    avatar: choice(look.avatar, [0, 1, 2, 3, 4], 0),
    wall: choice(look.wall, WALLS, WALLS[0]),
    rookie: look.rookie === true,
    gear,
  };
}
