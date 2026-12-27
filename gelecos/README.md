# Gelecos

Jogo de dedução online para 2 a 4 pessoas. Cada um tem 5 bonequinhos de gelatina com números nas costas:
todo mundo vê os seus, menos você. Roda no navegador do celular ou do computador, sem instalar nada.

## Idiomas

Português, italiano e inglês. Cada aparelho segue o próprio idioma, mesmo com todos na mesma sala
(outros idiomas veem inglês). Dá para trocar na tela inicial ou em "Regras". Os textos ficam em `public/i18n.js`.

## O que tem

- **Perfil**: nome, avatar entre os 5 gelecos e papel de parede da própria área, visíveis para todos na sala.
- **Tela do turno**: os gelecos em 3D (sem biblioteca, cerca de 5 KB comprimidos). Sem WebGL, usa a versão 2D; com
  "reduzir movimento" ligado no aparelho, quase não há animação.
- **Modo Rookie**: o computador sombreia na prancheta o que já dá para eliminar, e os outros veem o selo.
- **Tutorial** de 4 passos, com "não mostrar de novo". Reabre pelo menu.
- **Já sei** fica discreto no canto de cima, porque só se usa uma vez.

## Criar acessórios

O sistema já conta vitórias, libera, equipa e mostra aos outros. O catálogo está vazio: basta acrescentar itens à lista
`ITEMS` em `public/gear.js` (o formato está explicado lá). Eles aparecem nas peças, no avatar e no perfil; a tela 3D do
turno mostra a reserva, que não é de ninguém, por isso fica sem acessórios.

As vitórias são contadas pelo servidor e ligadas ao aparelho: limpar os dados do navegador ou trocar de aparelho recomeça do zero.

## Publicar na Netlify

> Só conecte este repositório à Netlify quando quiser publicar: depois de conectado, cada push na branch principal gasta créditos.

Em <https://app.netlify.com>: **Add new project → Import an existing project → GitHub**, escolha este repositório e
toque em **Deploy**. O `netlify.toml` já traz a configuração; não há chave nem banco de dados para preencher.
Para conferir, `/api/saude` deve responder `{"ok":true}`.

### Custos no plano Free (consultado em 27/12/2026)

- São 300 créditos por mês. Cada publicação em produção gasta 15, e, com o GitHub conectado, cada push publica de novo.
- O servidor gasta 3 créditos por hora ligado e desliga sozinho 5 minutos depois que a última pessoa sai.
- Contas criadas antes de 16/12/2026 não pagam o servidor até 07/01/2027.
- Salas sem jogadas por 20 minutos se desconectam, e abas escondidas por 3 minutos também, para poupar créditos.

O Netlify Server está em Acesso Antecipado, com lançamento geral marcado para 07/01/2027.

## Como funciona

| Parte | Arquivo |
|---|---|
| Regras (módulo puro) | `lib/game.mjs` |
| Salas, reconexão e gravação | `lib/rooms.mjs`, `lib/stores.mjs` |
| Entrada do servidor na Netlify | `netlify/server/index.mjs` |
| Tela | `public/app.js`, `public/style.css` |
| Traduções | `public/i18n.js` |
| Bonequinhos na mesa e em 3D | `public/jelly.js`, `public/gel3d.js` |
| Tela do turno | `public/turn.js` |
| Papéis de parede e acessórios | `public/gear.js` |
| Deduções do modo Rookie | `public/deduce.js` |
| Imagens geradas do modelo 3D | `tools/gerar-imagens.mjs` |

- O servidor decide tudo e só manda a cada pessoa o que ela pode ver: os próprios números nunca chegam ao aparelho.
- Cada jogada é gravada no Netlify Blobs antes de aparecer. Quem cai volta ao mesmo lugar abrindo o link no mesmo aparelho.
- Salas são apagadas depois de 24 horas sem uso, quando alguém cria uma nova.
- A prancheta fica só no aparelho de cada um.

Para desenvolver: `npm install`, `npm test`, `npm run dev`.

Fonte Baloo 2 (licença OFL, em `public/fonts/OFL.txt`) e qrcode-generator (MIT, em `public/vendor`).
