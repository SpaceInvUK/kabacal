// Idiomas do jogo. Cada aparelho usa o seu, mesmo com todos na mesma sala.
const pt = {
  title: "Gelecos: descubra os seus 5 números", yourTurnTitle: "Sua vez! · Gelecos", langLabel: "Idioma",
  colors: ["verde", "rosa", "azul", "vermelho", "laranja"],
  dots: (n) => `${n} ${n > 1 ? "pontinhos" : "pontinho"}`,
  nth: (i) => `${i}º`,
  jellyBack: (c, n, d) => `Geleco ${c}, número ${n}, ${d}`, jellyFront: (c) => `Geleco ${c}, número escondido`,
  mineLabel: (i, c) => `Seu ${i}º geleco, ${c}`,
  noConn: "Sem conexão. Aguarde um instante.", rested: "A sala descansou um pouquinho.", connecting: "Conectando…", reconnecting: "Reconectando…", backToGame: "Voltar ao jogo", entering: "Entrando…",
  you: "Você", someone: "Alguém",
  lead: "Cinco gelecos guardam os seus números nas costas. Todo mundo vê, menos você. Descubra os cinco antes dos outros!",
  yourName: "Seu nome", create: "Criar uma sala", or: "ou entre em uma", roomCode: "Código da sala", join: "Entrar", createOther: "Quero criar outra sala", how: "Como se joga?",
  codeLen: "O código tem 4 letras.",
  invite: "Chame a turma", sendInvite: "Enviar convite", copyLink: "Copiar link", copied: "Link copiado!", sendThis: (u) => `Envie este link: ${u}`, shareText: (c) => `Vem jogar Gelecos! Sala ${c}`, qr: "QR code para entrar na sala",
  scan: "Aponte a câmera do celular para o QR code ou digite o código no site. Vale de perto e de longe.",
  inRoom: (n) => `Na sala: ${n} de 4`, youTag: "(você)", madeRoom: "Criou a sala", ready: "Já está na sala", offline: "Sem conexão", remove: "Remover", removeWho: (p) => `Remover ${p}`,
  whoStarts: "Quem começa?", youngest: "(a regra é o mais novo)", draw: "Sorteio", waitMore: "Esperando mais alguém…", start: "Começar a partida",
  waitHost: (p) => `Esperando ${p} começar…`, opener: (p, me) => (me ? "Você joga primeiro." : `Quem joga primeiro é ${p}.`),
  room: (c) => `Sala ${c}`, soundOn: "Som: sim", soundOff: "Som: não", moves: "Jogadas", rules: "Regras", leave: "Sair",
  others: "Outros jogadores", center: "Centro da mesa", yours: "Seus gelecos", board: "Sua prancheta", onlyYou: "só você vê", order: "do menor para o maior", outSee: "Você está fora. Veja os seus números!",
  noTable: "Não há mais gelecos abertos.", reserve: "Reserva", pile: (q, c) => `${q} na cor ${c}`,
  left: "Saiu", won: "Venceu!", wrong: "Errou", wrongOut: "Errou, fora da partida", playing: "Jogando agora",
  crossed: "riscado", boxLabel: (i, c) => `Seu ${i}º número, ${c}`, crossSeen: "Riscar os que estou vendo", clear: "Limpar",
  toastWrong: (p, me) => (me ? "Você errou e está fora." : `${p} errou e está fora da partida.`), toastLeft: (p, me) => (me ? "Você saiu da partida." : `${p} saiu da partida.`),
  logStart: (p) => `${p} começa a partida.`, logReveal: (p, me, n) => `${p} revelou ${n}`,
  place: (s) => (s === 0 ? "antes do 1º geleco" : s === 5 ? "depois do 5º geleco" : `entre o ${s}º e o ${s + 1}º`),
  logPos: (p, me, by, byMe, n, place) => `${p} perguntou a ${byMe ? "você" : by} onde fica ${n}: ${place}${me ? " da sua fila" : ""}.`,
  logCmp: (p, me, by, byMe, n, i, c, ans) => `${p} comparou ${n} com o ${i}º geleco (${c}). ${byMe ? "Você" : by} respondeu: ${ans}`,
  yes: "Sim, mesmos pontinhos!", no: "Não, pontinhos diferentes.",
  logWrong: (p, me, nums, w) => `${p} declarou ${nums} e ${w("errou")}.`, logSkip: (p, me) => `A vez de ${me ? "<b>você</b>" : p} foi pulada.`, logWin: (p) => `${p} venceu!`, ended: "Partida encerrada.",
  again: "Jogar de novo", noMore: "<b>Acabaram os gelecos!</b> Agora é só deduzir e declarar.", watching: "Você está assistindo.", turnOf: (p) => `Vez de ${p}.`, skip: "Pular a vez (sem conexão)",
  revealLabel: (c, q) => `Revelar ${c}, restam ${q}`,
  pickOne: "<b>Sua vez!</b> Toque em um dos gelecos abertos no centro para pedir uma dica com ele.", askTo: "Pedir a dica para", askWith: (n, to) => `Pedir uma dica com ${n} a ${to}`,
  sameAs: (n) => `${n} tem os mesmos pontinhos de qual dos seus?`, cmpLabel: (i, c) => `Comparar com o seu ${i}º, ${c}`, back: "Voltar",
  pos: "Posição", posSub: "onde ele se encaixa?", cmp: "Comparação", cmpSub: "mesmos pontinhos?", shout: "Já sei",
  close: "Fechar", cancel: "Cancelar",
  guessTitle: "Quais são os seus 5 números?", guessWarn: "Você só tem <b>uma chance</b>: se errar um, está fora da partida.", guessLabel: (i, c) => `${i}º número, ${c}`, declare: "Declarar agora", think: "Pensar mais",
  allFive: "Preencha os cinco números.", growing: "Os números precisam crescer da esquerda para a direita.",
  youWon: "Você venceu!", exact: "Os cinco números estavam certos:", last: "Só restou uma pessoa sem errar. Os números eram:", seeTable: "Ver a mesa",
  comeBack: "Caiu ou trocou de aba? Abra o mesmo link no mesmo aparelho e você volta para o seu lugar.",
  leaveGame: "Sair da partida? Você não poderá voltar para ela.", leaveRoom: "Sair da sala?", wipe: "Limpar toda a prancheta?",
  yourTurn: "Sua vez!", chooseReveal: "Escolha um geleco da reserva para revelar.", leftCount: (q) => (q === 1 ? "resta 1" : `restam ${q}`), seeBoard: "Ver o tabuleiro primeiro", pickNow: "Escolher um geleco",
  hintsHere: "As suas dicas vão aparecer aqui.",
  menu: "Menu", openTable: "Abertos no centro", myCorner: "Seu cantinho", chooseAvatar: "Escolha o seu geleco", wallTitle: "Papel de parede", walls: ["Liso", "Bolinhas", "Listras", "Nuvens", "Estrelas", "Ondas", "Folhas", "Xadrez"],
  gearTitle: "Acessórios", gearSoon: "Em breve! As suas vitórias já estão contando para liberar os primeiros.", wins: (n) => `${n} ${n === 1 ? "vitória" : "vitórias"}`, gearLock: (n) => `com ${n} ${n === 1 ? "vitória" : "vitórias"}`, gearNew: (i) => `Novo acessório liberado: ${i}!`, everyone: "Todos na sala veem o seu cantinho.",
  rookie: "Modo Rookie", rookieInfo: "O computador marca na sua prancheta o que já dá para eliminar. Os outros veem o selo Rookie.", rookieLocked: "O selo fica até o fim da partida.", rookieBoard: "Rookie: as casas sombreadas já foram eliminadas pelo computador.", autoOut: "eliminado pelo computador",
  tutorial: "Tutorial", next: "Próximo", prev: "Voltar", letsGo: "Vamos lá!", skipTut: "Pular", dontShow: "Não mostrar de novo", stepOf: (a, b) => `${a} de ${b}`,
  tut: [["Números nas costas", "Você tem 5 gelecos, do menor para o maior. Eles olham para você: o número fica nas costas, e só os outros veem."], ["Na sua vez, revele um", "Escolha uma cor da reserva. O geleco mostra o número e vai para o centro da mesa."], ["Depois, peça uma dica", "Use um dos abertos no centro. <b>Posição</b>: onde ele cabe na sua fila. <b>Comparação</b>: se tem os mesmos pontinhos de um dos seus."], ["Risque e descubra", "Risque na prancheta o que não pode ser seu. Quando souber os 5, toque em <b>Já sei</b>, no canto de cima. É uma chance só!"]],
  help: (grid) => `<h2>Como se joga</h2>
    <p><b>Objetivo:</b> descobrir os seus 5 números antes dos outros.</p>
    <h3>Os gelecos</h3><p>São 60, de 1 a 60, em 5 cores. Cada um tem de 1 a 3 pontinhos nas costas. Você recebe um de cada cor, já em ordem crescente. Todos veem os seus números, menos você.</p>${grid}
    <h3>Na sua vez</h3><ol><li><b>Revele</b> um geleco da reserva, da cor que quiser. Ficam 6 abertos no centro.</li>
    <li><b>Peça uma dica</b> a alguém ao seu lado, com um dos 6:<br><b>Posição:</b> onde esse número se encaixa na sua fila.<br><b>Comparação:</b> se ele tem a mesma quantidade de pontinhos que um dos seus.</li></ol>
    <p>O geleco usado fica ao lado da sua fila, à vista de todos. A resposta sai certinha, porque é o jogo que confere.</p>
    <h3>Já sei</h3><p>A qualquer momento, mesmo fora da sua vez, declare os 5 números. Acertou tudo, venceu. Errou um, está fora e os outros continuam. Se todos menos uma pessoa errarem, ela vence.</p>
    <h3>Prancheta</h3><p>Toque nos números para riscar os que não podem ser seus, e anote os palpites nas 5 caixas de cima. Cada número existe uma vez só: tudo o que está à vista pode ser riscado.</p>`,
  err: {
    name: "Escreva seu nome.", started: "Essa partida já começou. Peça para avisarem quando ela acabar.", full: "A sala está cheia (máximo de 4 pessoas).", already: "A partida já começou.",
    hostStarts: "Quem criou a sala é que começa a partida.", need2: "São necessárias pelo menos 2 pessoas.", noGame: "Não há partida em andamento.", notTurn: "Ainda não é a sua vez.", notNow: "Essa ação não vale agora.",
    noColor: "Não há mais gelecos dessa cor na reserva.", pickTable: "Escolha um geleco aberto no centro.", pickNeighbor: "Peça a dica a alguém ao seu lado.", pickOwn: "Escolha um dos seus gelecos.",
    usedChance: "Você já usou a sua chance.", fill5: "Preencha os 5 números.", ascending: "Os números precisam estar em ordem crescente.", cantKick: "Não é possível remover essa pessoa.", goneAlready: "Essa pessoa já saiu.",
    hostStarter: "Só quem criou a sala escolhe quem começa.", connected: "Essa pessoa ainda está conectada.", notOver: "A partida ainda não acabou.", notInRoom: "Você não está mais nesta sala.",
    badAction: "Ação desconhecida.", badToken: "Identificação inválida. Recarregue a página.", noRoom: "Sala não encontrada. Confira o código.", joinFirst: "Entre em uma sala primeiro.", server: "O servidor tropeçou. Tente de novo.",
  },
};

const it = {
  title: "Gelecos: scopri i tuoi 5 numeri", yourTurnTitle: "Tocca a te! · Gelecos", langLabel: "Lingua",
  colors: ["verde", "rosa", "azzurro", "rosso", "arancione"],
  dots: (n) => `${n} ${n > 1 ? "puntini" : "puntino"}`,
  nth: (i) => `${i}º`,
  jellyBack: (c, n, d) => `Geleco ${c}, numero ${n}, ${d}`, jellyFront: (c) => `Geleco ${c}, numero nascosto`,
  mineLabel: (i, c) => `Il tuo ${i}º geleco, ${c}`,
  noConn: "Nessuna connessione. Aspetta un attimo.", rested: "La stanza si è riposata un po’.", connecting: "Connessione…", reconnecting: "Riconnessione…", backToGame: "Torna al gioco", entering: "Sto entrando…",
  you: "Tu", someone: "Qualcuno",
  lead: "Cinque gelecos portano i tuoi numeri sulla schiena. Li vedono tutti, tranne te. Scoprili tutti e cinque prima degli altri!",
  yourName: "Il tuo nome", create: "Crea una stanza", or: "oppure entra in una", roomCode: "Codice della stanza", join: "Entra", createOther: "Voglio creare un’altra stanza", how: "Come si gioca?",
  codeLen: "Il codice ha 4 lettere.",
  invite: "Invita gli amici", sendInvite: "Invia l’invito", copyLink: "Copia il link", copied: "Link copiato!", sendThis: (u) => `Invia questo link: ${u}`, shareText: (c) => `Vieni a giocare a Gelecos! Stanza ${c}`, qr: "Codice QR per entrare nella stanza",
  scan: "Inquadra il codice QR con la fotocamera del telefono o scrivi il codice sul sito. Funziona da vicino e da lontano.",
  inRoom: (n) => `Nella stanza: ${n} su 4`, youTag: "(tu)", madeRoom: "Ha creato la stanza", ready: "In attesa di giocare", offline: "Non in linea", remove: "Rimuovi", removeWho: (p) => `Rimuovi ${p}`,
  whoStarts: "Chi inizia?", youngest: "(la regola dice il più giovane)", draw: "A sorte", waitMore: "Aspettiamo qualcun altro…", start: "Inizia la partita",
  waitHost: (p) => `Aspettiamo che ${p} dia il via…`, opener: (p, me) => (me ? "Il primo turno è tuo." : `Il primo turno è di ${p}.`),
  room: (c) => `Stanza ${c}`, soundOn: "Audio: sì", soundOff: "Audio: no", moves: "Mosse", rules: "Regole", leave: "Esci",
  others: "Altri giocatori", center: "Centro del tavolo", yours: "I tuoi gelecos", board: "La tua lavagnetta", onlyYou: "la vedi solo tu", order: "dal più piccolo al più grande", outSee: "Sei fuori. Ecco i tuoi numeri!",
  noTable: "Non ci sono più gelecos scoperti.", reserve: "Riserva", pile: (q, c) => `${q} di colore ${c}`,
  left: "Non è più in partita", won: "Ha vinto!", wrong: "Ha sbagliato", wrongOut: "Ha sbagliato, è fuori", playing: "Sta giocando",
  crossed: "barrato", boxLabel: (i, c) => `Il tuo ${i}º numero, ${c}`, crossSeen: "Barra quelli che vedo", clear: "Cancella tutto",
  toastWrong: (p, me) => (me ? "Hai sbagliato e sei fuori." : `${p} ha sbagliato ed è fuori dalla partita.`), toastLeft: (p, me) => (me ? "Hai lasciato la partita." : `${p} ha lasciato la partita.`),
  logStart: (p, me) => (me ? `${p} inizi la partita.` : `${p} inizia la partita.`), logReveal: (p, me, n) => `${p} ${me ? "hai" : "ha"} scoperto ${n}`,
  place: (s) => (s === 0 ? "prima del 1º geleco" : s === 5 ? "dopo il 5º geleco" : `tra il ${s}º e il ${s + 1}º`),
  logPos: (p, me, by, byMe, n, place) => `${p} ${me ? "hai" : "ha"} chiesto a ${byMe ? "te" : by} dove va ${n}: ${place}${me ? " della tua fila" : ""}.`,
  logCmp: (p, me, by, byMe, n, i, c, ans) => `${p} ${me ? "hai" : "ha"} confrontato ${n} con il ${i}º geleco (${c}). ${byMe ? "Tu hai" : `${by} ha`} risposto: ${ans}`,
  yes: "Sì, stessi puntini!", no: "No, puntini diversi.",
  logWrong: (p, me, nums, w) => `${p} ${me ? "hai" : "ha"} dichiarato ${nums} e ${w(me ? "hai sbagliato" : "ha sbagliato")}.`, logSkip: (p, me) => (me ? "Il tuo turno è stato saltato." : `Il turno di ${p} è stato saltato.`), logWin: (p, me) => (me ? `${p} hai vinto!` : `${p} ha vinto!`), ended: "Partita finita.",
  again: "Gioca ancora", noMore: "<b>I gelecos sono finiti!</b> Ora non resta che dedurre e dichiarare.", watching: "Stai guardando.", turnOf: (p) => `Tocca a ${p}.`, skip: "Salta il turno (non in linea)",
  revealLabel: (c, q) => `Scopri ${c}, ne restano ${q}`,
  pickOne: "<b>Tocca a te!</b> Tocca uno dei gelecos scoperti al centro per chiedere un indizio.", askTo: "Chiedi l’indizio a", askWith: (n, to) => `Chiedi un indizio con ${n} a ${to}`,
  sameAs: (n) => `${n} ha gli stessi puntini di quale dei tuoi?`, cmpLabel: (i, c) => `Confronta con il tuo ${i}º, ${c}`, back: "Indietro",
  pos: "Posizione", posSub: "dove si inserisce?", cmp: "Confronto", cmpSub: "stessi puntini?", shout: "Lo so",
  close: "Chiudi", cancel: "Annulla",
  guessTitle: "Quali sono i tuoi 5 numeri?", guessWarn: "Hai <b>una sola possibilità</b>: se ne sbagli uno, sei fuori dalla partita.", guessLabel: (i, c) => `${i}º numero, ${c}`, declare: "Dichiara ora", think: "Ci penso ancora",
  allFive: "Inserisci tutti e cinque i numeri.", growing: "I numeri devono crescere da sinistra a destra.",
  youWon: "Hai vinto!", exact: "I cinque numeri erano giusti:", last: "È rimasta una sola persona senza errori. I numeri erano:", seeTable: "Guarda il tavolo",
  comeBack: "È caduta la linea o hai cambiato scheda? Apri lo stesso link sullo stesso dispositivo e ritrovi il tuo posto.",
  leaveGame: "Vuoi lasciare la partita? Non potrai rientrare.", leaveRoom: "Vuoi uscire dalla stanza?", wipe: "Cancellare tutta la lavagnetta?",
  yourTurn: "Tocca a te!", chooseReveal: "Scegli un geleco della riserva da scoprire.", leftCount: (q) => (q === 1 ? "ne resta 1" : `ne restano ${q}`), seeBoard: "Prima guarda il tavolo", pickNow: "Scegli un geleco",
  hintsHere: "I tuoi indizi appariranno qui.",
  menu: "Menu", openTable: "Scoperti al centro", myCorner: "Il tuo angolino", chooseAvatar: "Scegli il tuo geleco", wallTitle: "Carta da parati", walls: ["Liscia", "Pallini", "Righe", "Nuvole", "Stelle", "Onde", "Foglie", "Scacchi"],
  gearTitle: "Accessori", gearSoon: "In arrivo! Le tue vittorie contano già per sbloccare i primi.", wins: (n) => `${n} ${n === 1 ? "vittoria" : "vittorie"}`, gearLock: (n) => `con ${n} ${n === 1 ? "vittoria" : "vittorie"}`, gearNew: (i) => `Nuovo accessorio sbloccato: ${i}!`, everyone: "Tutti nella stanza vedono il tuo angolino.",
  rookie: "Modalità Rookie", rookieInfo: "Il computer segna sulla tua lavagnetta ciò che si può già escludere. Gli altri vedono il distintivo Rookie.", rookieLocked: "Il distintivo resta fino alla fine della partita.", rookieBoard: "Rookie: le caselle ombreggiate sono già state escluse dal computer.", autoOut: "escluso dal computer",
  tutorial: "Tutorial", next: "Avanti", prev: "Indietro", letsGo: "Si comincia!", skipTut: "Salta", dontShow: "Non mostrare più", stepOf: (a, b) => `${a} di ${b}`,
  tut: [["Numeri sulla schiena", "Hai 5 gelecos, dal più piccolo al più grande. Guardano verso di te: il numero è sulla schiena e lo vedono solo gli altri."], ["Nel tuo turno, scoprine uno", "Scegli un colore dalla riserva. Il geleco mostra il numero e va al centro del tavolo."], ["Poi chiedi un indizio", "Usa uno di quelli al centro. <b>Posizione</b>: dove si inserisce nella tua fila. <b>Confronto</b>: se ha gli stessi puntini di uno dei tuoi."], ["Barra e scopri", "Barra sulla lavagnetta ciò che non può essere tuo. Quando sai tutti e 5, tocca <b>Lo so</b>, nell’angolo in alto. Hai una sola possibilità!"]],
  help: (grid) => `<h2>Come si gioca</h2>
    <p><b>Obiettivo:</b> scoprire i tuoi 5 numeri prima degli altri.</p>
    <h3>I gelecos</h3><p>Sono 60, da 1 a 60, in 5 colori. Ognuno ha da 1 a 3 puntini sulla schiena. Ne ricevi uno per colore, già in ordine crescente. Tutti vedono i tuoi numeri, tranne te.</p>${grid}
    <h3>Nel tuo turno</h3><ol><li><b>Scopri</b> un geleco della riserva, del colore che vuoi. Al centro ce ne sono così 6 scoperti.</li>
    <li><b>Chiedi un indizio</b> a chi ti sta accanto, usando uno dei 6:<br><b>Posizione:</b> dove si inserisce quel numero nella tua fila.<br><b>Confronto:</b> se ha lo stesso numero di puntini di uno dei tuoi.</li></ol>
    <p>Il geleco usato resta accanto alla tua fila, visibile a tutti. La risposta è sempre giusta, perché la controlla il gioco.</p>
    <h3>Lo so</h3><p>In qualsiasi momento, anche fuori dal tuo turno, dichiara i 5 numeri. Se sono tutti giusti, hai vinto. Se ne sbagli uno, sei fuori e gli altri continuano. Se sbagliano tutti tranne una persona, vince lei.</p>
    <h3>Lavagnetta</h3><p>Tocca i numeri per barrare quelli che non possono essere tuoi e segna le tue ipotesi nelle 5 caselle in alto. Ogni numero esiste una volta sola: tutto ciò che vedi si può barrare.</p>`,
  err: {
    name: "Scrivi il tuo nome.", started: "Questa partita è già iniziata. Fatti avvisare quando finisce.", full: "La stanza è piena (massimo 4 persone).", already: "La partita è già iniziata.",
    hostStarts: "La partita la avvia chi ha creato la stanza.", need2: "Servono almeno 2 persone.", noGame: "Non c’è nessuna partita in corso.", notTurn: "Non è ancora il tuo turno.", notNow: "Questa azione ora non è valida.",
    noColor: "Non ci sono più gelecos di questo colore nella riserva.", pickTable: "Scegli un geleco scoperto al centro.", pickNeighbor: "Chiedi l’indizio a chi ti sta accanto.", pickOwn: "Scegli uno dei tuoi gelecos.",
    usedChance: "Hai già usato la tua possibilità.", fill5: "Inserisci i 5 numeri.", ascending: "I numeri devono essere in ordine crescente.", cantKick: "Non puoi rimuovere questa persona.", goneAlready: "Questa persona è già uscita.",
    hostStarter: "Solo chi ha creato la stanza decide chi inizia.", connected: "Questa persona è ancora in linea.", notOver: "La partita non è ancora finita.", notInRoom: "Non sei più in questa stanza.",
    badAction: "Azione sconosciuta.", badToken: "Identificazione non valida. Ricarica la pagina.", noRoom: "Stanza non trovata. Controlla il codice.", joinFirst: "Prima entra in una stanza.", server: "Il server è inciampato. Riprova.",
  },
};

const nth = (i) => `${i}${["th", "st", "nd", "rd"][i] ?? "th"}`;
const en = {
  title: "Gelecos: find your 5 numbers", yourTurnTitle: "Your turn! · Gelecos", langLabel: "Language",
  colors: ["green", "pink", "blue", "red", "orange"],
  dots: (n) => `${n} ${n > 1 ? "dots" : "dot"}`,
  nth,
  jellyBack: (c, n, d) => `${c} geleco, number ${n}, ${d}`, jellyFront: (c) => `${c} geleco, hidden number`,
  mineLabel: (i, c) => `Your ${nth(i)} geleco, ${c}`,
  noConn: "No connection. Hang on a moment.", rested: "The room took a little nap.", connecting: "Connecting…", reconnecting: "Reconnecting…", backToGame: "Back to the game", entering: "Joining…",
  you: "You", someone: "Someone",
  lead: "Five gelecos carry your numbers on their backs. Everyone can see them, except you. Work out all five before the others do!",
  yourName: "Your name", create: "Create a room", or: "or join one", roomCode: "Room code", join: "Join", createOther: "Create a different room", how: "How to play",
  codeLen: "The code has 4 letters.",
  invite: "Invite your friends", sendInvite: "Send invite", copyLink: "Copy link", copied: "Link copied!", sendThis: (u) => `Send this link: ${u}`, shareText: (c) => `Come and play Gelecos! Room ${c}`, qr: "QR code to join the room",
  scan: "Point your phone camera at the QR code or type the code on the site. It works near or far.",
  inRoom: (n) => `In the room: ${n} of 4`, youTag: "(you)", madeRoom: "Created the room", ready: "Ready to play", offline: "Offline", remove: "Remove", removeWho: (p) => `Remove ${p}`,
  whoStarts: "Who goes first?", youngest: "(the rule says the youngest)", draw: "Random", waitMore: "Waiting for someone else…", start: "Start the game",
  waitHost: (p) => `Waiting for ${p} to start…`, opener: (p, me) => (me ? "You go first." : `${p} goes first.`),
  room: (c) => `Room ${c}`, soundOn: "Sound: on", soundOff: "Sound: off", moves: "Moves", rules: "Rules", leave: "Leave",
  others: "Other players", center: "Middle of the table", yours: "Your gelecos", board: "Your board", onlyYou: "only you see this", order: "smallest to largest", outSee: "You are out. Here are your numbers!",
  noTable: "No face-up gelecos left.", reserve: "Supply", pile: (q, c) => `${q} ${c}`,
  left: "Left", won: "Winner!", wrong: "Wrong guess", wrongOut: "Wrong guess, out", playing: "Playing now",
  crossed: "crossed out", boxLabel: (i, c) => `Your ${nth(i)} number, ${c}`, crossSeen: "Cross out what I can see", clear: "Clear",
  toastWrong: (p, me) => (me ? "Wrong guess. You are out." : `${p} guessed wrong and is out.`), toastLeft: (p) => `${p} left the game.`,
  logStart: (p, me) => `${p} ${me ? "go" : "goes"} first.`, logReveal: (p, me, n) => `${p} revealed ${n}`,
  place: (s) => (s === 0 ? "before the 1st geleco" : s === 5 ? "after the 5th geleco" : `between the ${nth(s)} and ${nth(s + 1)}`),
  logPos: (p, me, by, byMe, n, place) => `${p} asked ${byMe ? "you" : by} where ${n} goes: ${place}${me ? " in your row" : ""}.`,
  logCmp: (p, me, by, byMe, n, i, c, ans) => `${p} compared ${n} with the ${nth(i)} geleco (${c}). ${byMe ? "You" : by} answered: ${ans}`,
  yes: "Yes, same dots!", no: "No, different dots.",
  logWrong: (p, me, nums, w) => `${p} declared ${nums} and ${w(me ? "were wrong" : "was wrong")}.`, logSkip: (p, me) => (me ? "Your turn was skipped." : `${p}’s turn was skipped.`), logWin: (p) => `${p} won!`, ended: "Game over.",
  again: "Play again", noMore: "<b>No gelecos left!</b> Now it’s down to deduction. Declare when ready.", watching: "You are watching.", turnOf: (p) => `${p}’s turn.`, skip: "Skip turn (offline)",
  revealLabel: (c, q) => `Reveal ${c}, ${q} left`,
  pickOne: "<b>Your turn!</b> Tap one of the face-up gelecos in the middle to ask for a clue with it.", askTo: "Ask for the clue from", askWith: (n, to) => `Use ${n} to ask for a clue from ${to}`,
  sameAs: (n) => `Which of yours to check for the same dots as ${n}?`, cmpLabel: (i, c) => `Compare with your ${nth(i)}, ${c}`, back: "Back",
  pos: "Position", posSub: "where does it fit?", cmp: "Compare", cmpSub: "same dots?", shout: "I know",
  close: "Close", cancel: "Cancel",
  guessTitle: "What are your 5 numbers?", guessWarn: "You only get <b>one chance</b>: one mistake and you are out of the game.", guessLabel: (i, c) => `${nth(i)} number, ${c}`, declare: "Declare now", think: "Keep thinking",
  allFive: "Fill in all five numbers.", growing: "The numbers must go up from left to right.",
  youWon: "You won!", exact: "All five numbers were right:", last: "Only one player was left without a mistake. The numbers were:", seeTable: "See the table",
  comeBack: "Lost connection or switched tabs? Open the same link on the same device to get your seat back.",
  leaveGame: "Leave the game? You won’t be able to rejoin it.", leaveRoom: "Leave the room?", wipe: "Clear the whole board?",
  yourTurn: "Your turn!", chooseReveal: "Choose a geleco from the supply to reveal.", leftCount: (q) => `${q} left`, seeBoard: "See the table first", pickNow: "Choose a geleco",
  hintsHere: "Your clues will show up here.",
  menu: "Menu", openTable: "Face up in the middle", myCorner: "Your corner", chooseAvatar: "Choose your geleco", wallTitle: "Wallpaper", walls: ["Plain", "Dots", "Stripes", "Clouds", "Stars", "Waves", "Leaves", "Checks"],
  gearTitle: "Accessories", gearSoon: "Coming soon! Your wins already count towards unlocking the first ones.", wins: (n) => `${n} ${n === 1 ? "win" : "wins"}`, gearLock: (n) => `at ${n} ${n === 1 ? "win" : "wins"}`, gearNew: (i) => `New accessory unlocked: ${i}!`, everyone: "Everyone in the room can see your corner.",
  rookie: "Rookie mode", rookieInfo: "The computer marks on your board what can already be ruled out. Other players see a Rookie badge.", rookieLocked: "The badge stays until the end of the game.", rookieBoard: "Rookie: shaded squares have been ruled out by the computer.", autoOut: "ruled out by the computer",
  tutorial: "Tutorial", next: "Next", prev: "Back", letsGo: "Let’s play!", skipTut: "Skip", dontShow: "Don’t show again", stepOf: (a, b) => `${a} of ${b}`,
  tut: [["Numbers on their backs", "You have 5 gelecos, smallest to largest. They face you: the number is on the back, where only the others can see it."], ["On your turn, reveal one", "Choose a colour from the supply. The geleco shows its number and goes to the middle of the table."], ["Then ask for a clue", "Use one of those in the middle. <b>Position</b>: where it fits in your row. <b>Compare</b>: whether it has the same dots as one of yours."], ["Cross out and work it out", "On your board, cross out what can’t be yours. When you know all 5, tap <b>I know</b> in the top corner. You only get one chance!"]],
  help: (grid) => `<h2>How to play</h2>
    <p><b>Goal:</b> work out your 5 numbers before anyone else.</p>
    <h3>The gelecos</h3><p>There are 60, numbered 1 to 60, in 5 colours. Each has 1 to 3 dots on its back. You get one of each colour, already in ascending order. Everyone sees your numbers, except you.</p>${grid}
    <h3>On your turn</h3><ol><li><b>Reveal</b> a geleco from the supply, in any colour you like. That makes 6 face up in the middle.</li>
    <li><b>Ask for a clue</b> from a player next to you, using one of the 6:<br><b>Position:</b> where that number fits in your row.<br><b>Compare:</b> whether it has the same number of dots as one of yours.</li></ol>
    <p>The geleco you used stays by your row for everyone to see. Answers are always right, because the game checks them.</p>
    <h3>I know</h3><p>At any time, even when it isn’t your turn, declare your 5 numbers. All correct and you win. One mistake and you are out, while the others play on. If everyone but one player gets it wrong, that player wins.</p>
    <h3>Board</h3><p>Tap numbers to cross out the ones that can’t be yours, and note your guesses in the 5 boxes at the top. Each number exists only once, so anything you can see can be crossed out.</p>`,
  err: {
    name: "Enter your name.", started: "This game has already started. Ask them to tell you when it ends.", full: "The room is full (4 players maximum).", already: "The game has already started.",
    hostStarts: "Whoever created the room starts the game.", need2: "You need at least 2 players.", noGame: "There is no game in progress.", notTurn: "It isn’t your turn yet.", notNow: "You can’t do that right now.",
    noColor: "No gelecos of that colour left in the supply.", pickTable: "Choose a face-up geleco from the middle.", pickNeighbor: "Ask a player next to you.", pickOwn: "Choose one of your gelecos.",
    usedChance: "You have already used your chance.", fill5: "Fill in the 5 numbers.", ascending: "The numbers must be in ascending order.", cantKick: "You can’t remove that player.", goneAlready: "That player has already left.",
    hostStarter: "Only the room’s creator chooses who goes first.", connected: "That player is still connected.", notOver: "The game isn’t over yet.", notInRoom: "You are no longer in this room.",
    badAction: "Unknown action.", badToken: "Invalid identification. Reload the page.", noRoom: "Room not found. Check the code.", joinFirst: "Join a room first.", server: "The server stumbled. Try again.",
  },
};

export const LANGS = { pt, it, en };
export const LANG_NAMES = { pt: "Português", it: "Italiano", en: "English" };

/** Primeiro idioma do aparelho que o jogo fala; se nenhum, inglês. */
export function detect(prefs = navigator.languages?.length ? navigator.languages : [navigator.language]) {
  for (const pref of prefs) {
    const base = String(pref).toLowerCase().split(/[-_]/)[0];
    if (Object.hasOwn(LANGS, base)) return base;
  }
  return "en";
}

export let T = en;
export function use(lang) { T = LANGS[lang] ?? en; }
