# Gelecos

Jogo de dedução online para 2 a 4 pessoas. Cada um tem 5 bonequinhos de gelatina com números nas costas:
todo mundo vê os seus, menos você. Roda no navegador do celular ou do computador, sem instalar nada.

## Publicar na Netlify (tudo pelo navegador, até no celular)

1. Entre em <https://app.netlify.com> e toque em **Add new project → Import an existing project**.
2. Escolha **GitHub**, autorize se pedir, e selecione o repositório **kabacal**.
   Se ele não aparecer, use o link para configurar o app da Netlify no GitHub e libere esse repositório.
3. Preencha:
   | Campo | Valor |
   |---|---|
   | Project name | um nome livre, por exemplo `gelecos-da-familia` (vira o endereço do site) |
   | Branch to deploy | `claude/busy-bohr-v37h3t` |
   | Base directory | `gelecos` |
   | Build command | deixe vazio |
   | Publish directory | `gelecos/public` (se já vier preenchido, não mude) |
4. Toque em **Deploy** e espere aparecer **Published**.
5. Abra `https://SEU-NOME.netlify.app/api/saude`. Deve aparecer `{"ok":true}`.
6. Abra `https://SEU-NOME.netlify.app`, crie uma sala e leia o QR code com outro celular.

Não há chave, banco de dados nem variável para configurar.

### Se algo der errado

- **`/api/saude` dá "Page not found"**: o *Base directory* não está como `gelecos`. Corrija em
  *Project configuration → Build & deploy* e use *Deploys → Trigger deploy*.
- **O jogo abre, mas fica em "Conectando…"**: veja os registros do Server no painel do projeto.
- **"Site not available"**: os créditos do mês acabaram.

### Custos no plano Free (consultado em 27/12/2026)

- São 300 créditos por mês. Cada publicação em produção gasta 15, e cada push neste branch publica de novo.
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
| Bonequinhos em SVG | `public/jelly.js` |

- O servidor decide tudo e só manda a cada pessoa o que ela pode ver: os próprios números nunca chegam ao aparelho.
- Cada jogada é gravada no Netlify Blobs antes de aparecer. Quem cai volta ao mesmo lugar abrindo o link no mesmo aparelho.
- Salas são apagadas depois de 24 horas sem uso, quando alguém cria uma nova.
- A prancheta fica só no aparelho de cada um.

Para desenvolver: `npm install`, `npm test`, `npm run dev`.

Fonte Baloo 2 (licença OFL, em `public/fonts/OFL.txt`) e qrcode-generator (MIT, em `public/vendor`).
