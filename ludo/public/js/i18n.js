// Ludo's own words, in English and in French.
// Values are strings with {placeholders} or functions of params (for plurals & grammar).
// HTML is only produced by a few keys (rules, intro steps); callers escape names first.
// Everything the three games share (the home and lobby screens, the chat, the menu, what the
// server can say) lives in shared/i18n.js.

import { addStrings } from '../../../shared/i18n.js';

const s = n => (n === 1 ? '' : 's');

const en = {
  // ---------- page ----------
  'home.tagline': 'A Ludo tournament: tables of four, new opponents every round, first to the score wins.',
  'title.page': 'Ludo Night',
  'title.turn': 'Your turn! · Ludo',

  // ---------- lobby ----------
  'lobby.start': p => `Start the tournament · ${p.n} players`,
  'lobby.oneTable': 'Everyone plays at one table.',
  'lobby.tables': 'Split into {n} tables ({sizes}), re-mixed after every round.',

  // ---------- rules (the host picks in the lobby) ----------
  'set.target': 'Score to win',
  'set.target.hint': '1st place at a table: 3 pts, 2nd: 2, 3rd: 1',
  'set.pieces': 'Pieces each',
  'set.pieces.hint': 'Fewer pieces, shorter rounds',
  'set.quick': 'Quick rounds',
  'set.quick.hint': 'A table stops when its first player brings every piece home',
  'set.turnTimer': 'Turn timer',
  'set.turnTimer.hint': 'Autopilot plays for whoever takes too long',
  'set.autoNext': 'Next round by itself',
  'set.autoNext.hint': 'A short break, then new tables',
  'opt.points': '{n} points',
  'opt.pieces': '{n} pieces',
  'opt.off': 'Off',
  'opt.seconds': '{n} s',

  'top.round': 'Round {n} · first to {target} pts',

  // ---------- the dock: whose turn, what to do, how ----------
  'turn.yours': 'Your turn',
  'turn.theirs': '{name}\'s turn',
  'turn.tableDone': 'Table finished',
  'turn.roundOver': 'Round over',
  'turn.over': 'Tournament over',

  'status.roll': 'Roll the die',
  'status.move': p => `Move ${p.n} square${s(p.n)}`,
  'status.raid': p => `Move ${p.n} square${s(p.n)}, or catch`,
  'status.autoplay': 'Autopilot is playing for you',
  'status.tableDone': 'This table is finished',
  'status.youPlaced': 'You finished {place}: +{points} pts',
  'status.roundOver': 'Round over',
  'status.roundOverHost': 'Round over: start the next one when you are ready',
  'status.champion': '{name} wins the tournament',
  'status.spectator': 'You join in next round',
  'status.waiting': '{name} is playing…',

  'explain.needSix': 'All your pieces are in your corner: you need a 6 to bring one out.',
  'explain.roll': 'Roll, then move one piece that many squares.',
  'explain.move': 'Tap a piece on a yellow pad.',
  'explain.raid': 'Tap the red-marked piece to catch it, or move one of yours.',
  'explain.trapped': 'A piece stuck in an opponent\'s lane backs out one square on a 6 or a 1.',
  'explain.waitTables': 'Waiting for the other tables: everyone gets new opponents after.',
  'explain.nextRound': 'New tables in a moment: other opponents.',
  'explain.sameTable': 'Same players, new colours.',
  'explain.watching': 'You are watching another table.',

  'autoplay.on': 'Play for me',
  'autoplay.off': 'I\'m back',
  'autoplay.title': 'The computer plays your turns until you tap “I\'m back” or move yourself',
  'tag.autoplay': 'auto',

  'die.roll': 'ROLL',
  'die.aria': 'Roll the die',
  'die.ariaValue': 'Die: {n}',
  'die.ariaIdle': 'Die',
  'board.label': 'Ludo board',

  'bubble.six': 'Six! Roll again',
  'bubble.noMove': 'No move',
  'bubble.threeSixes': 'Three 6s: turn lost',
  'bubble.captured': 'Captured!',
  'bubble.again.capture': 'Capture! Roll again',
  'bubble.again.home': 'Home! Roll again',

  'piece.you': 'Your piece {n}',
  'piece.theirs': '{name}\'s piece {n}',
  'piece.home': ', home',
  'piece.move': ', tap to move it',
  'piece.raid': ', tap to catch it',

  // ---------- standings and tables ----------
  'side.standings': 'Standings',
  'side.target': 'first to {n}',
  'side.atTable': 'table {n}',
  'side.waiting': 'next round',
  'side.wins': p => `${p.n} table${s(p.n)} won`,
  'side.tables': 'Tables',
  'tables.name': 'Table {n}',
  'tables.short': 'T{n}',
  'tables.turn': '{name} playing',
  'tables.won': '{name} won',
  'tables.watch': 'Watch table {n}',
  'watch.spectator': 'You play next round. Watching table {n}.',
  'watch.other': 'Watching table {n}.',
  'watch.back': 'My table',

  // ---------- shouts and toasts ----------
  'fx.youFinished': 'All home!',
  'fx.finished': '{name} finished!',
  'fx.first': '1st place!',
  'fx.champion': 'CHAMPION!',
  'fx.winner': '{name} wins!',
  'fx.home': 'HOME!',
  'toast.timeout': 'Time\'s up: autopilot played for you',
  'toast.newTable': p => `Round ${p.round}: you're playing ${p.names}`,
  'toast.placed': 'You finished {place} at your table: +{points} pts',

  // ---------- the log ----------
  'ev.round': p => `Round ${p.n} begins`,
  'ev.roll': p => `${p.name} rolled a ${p.value}`,
  'ev.out': p => `${p.name} brought a piece out`,
  'ev.move': p => `${p.name} moved ${p.steps} square${s(p.steps)}`,
  'ev.raid': p => `${p.name} broke into ${p.victimMe ? 'your' : `${p.victim}'s`} lane!`,
  'ev.back': p => `${p.name} backed out one square`,
  'ev.backOut': p => `${p.name} got out of the lane`,
  'ev.capture': p => (p.victimMe ? `${p.name} captured your piece!` : `${p.name} captured ${p.victim}'s piece!`),
  'ev.home': p => `${p.name} got a piece home`,
  'ev.finished': p => `${p.name} got every piece home (${p.place})`,
  'ev.noMove': p => `${p.name} rolled a ${p.value}: no piece can move`,
  'ev.threeSixes': p => `Three 6s in a row: ${p.me ? 'you lose' : `${p.name} loses`} the turn`,
  'ev.again': p => `${p.name} ${p.me ? 'roll' : 'rolls'} again${p.why === 'six' ? ' (six)' : p.why === 'capture' ? ' (capture)' : ' (piece home)'}`,
  'ev.timeout': p => `${p.name} ran out of time`,
  'ev.tableDone': 'Table {table} done: {places}',
  'ev.roundOver': p => `Round ${p.n} over`,
  'ev.gameOver': 'Tournament over!',
  'ev.leave': p => (p.me ? 'You left the table' : `${p.name} left the table`),

  // ---------- results between rounds and at the end ----------
  'results.round': 'Round {n} results',
  'results.youWin': 'You win the tournament!',
  'results.champion': '{name} wins the tournament!',
  'results.final': 'Final standings',
  'results.nextIn': 'Next round in',
  'results.mixed': 'new tables, new opponents',
  'results.nextNow': 'Next round now',
  'results.again': 'New tournament',
  'results.lobby': 'Back to lobby',
  'results.noAuto': 'The next round waits for {name}.',
  'results.nextHost': 'Start the next round when you are ready.',
  'res.viewBoard': 'View board',
  'res.next': 'Next round',
  'res.score': 'Score',
  'res.wins': 'Tables won',

  // ---------- first game ----------
  'intro.title': 'Ludo in 30 seconds',
  'intro.you': 'You are {color}. Your corner is always at the bottom left of the board.',
  'intro.go': 'Let\'s play!',
  'intro.more': 'Full rules',
  'intro.steps': `
    <li><b>Tap the die</b> on your turn. You need a <b>6</b> to bring a piece out of your corner.</li>
    <li><b>Tap a piece on a yellow pad</b> to move it. Pieces go clockwise round the board, then up your coloured lane to the middle.</li>
    <li><b>Land on an opponent</b> to send their piece back to its corner. Not on star squares: those are safe.</li>
    <li><b>Roll again</b> after a 6, a capture, or getting a piece home.</li>
    <li><b>Tournament:</b> your place at the table earns points (3, 2, 1). New tables every round. First to the target score wins.</li>`,

  'color.red': 'Red',
  'color.green': 'Green',
  'color.yellow': 'Yellow',
  'color.blue': 'Blue',
  'place.1': '1st',
  'place.2': '2nd',
  'place.3': '3rd',
  'place.4': '4th',

  'sys.ludoOn': 'Tournament on! First to {target} points wins.',
  'sys.ludoRound': 'Round {round}: new tables!',

  'rules.title': 'How to play Ludo',
  'rules.html': `
    <h3>A round of Ludo</h3>
    <ul>
      <li>Everyone's pieces start in their corner. Roll a <b>6</b> to bring one out onto your start square.</li>
      <li>Move one piece by the number you roll. Pieces go clockwise all the way round, then up your coloured lane to the middle (<b>home</b>). You need the exact number to get home.</li>
      <li>Land on an opponent's piece to <b>capture</b> it: it goes back to their corner. Start squares and star squares are <b>safe</b>.</li>
      <li><b>Raid:</b> a piece in its own coloured lane isn't safe. Roll exactly onto it and you can catch it (or simply move on). Your piece then stays in that lane and backs out one square on each <b>6</b> or <b>1</b>; the lane's owner can catch it there.</li>
      <li>Roll again after a <b>6</b>, a <b>capture</b>, or getting a piece <b>home</b>. Three 6s in a row lose the turn.</li>
      <li>If only one move is possible, it plays itself.</li>
    </ul>
    <h3>The tournament</h3>
    <ul>
      <li>Players are split into tables of at most 4.</li>
      <li>Each table plays a round. Places score <b>3, 2, 1, 0</b> points (with 2 players: 3 and 0).</li>
      <li><b>Quick rounds</b> (on by default): a table stops when its first player brings every piece home; the others are ranked by how far their pieces got.</li>
      <li>When every table is done, everyone is <b>re-seated</b>, so you meet new opponents.</li>
      <li>The first to reach the target score at the end of a round wins. Ties go to whoever won more tables.</li>
    </ul>
    <h3>Reading the board</h3>
    <ul>
      <li>Your corner is always at the bottom left, and your pieces are that colour.</li>
      <li>A <b>yellow pad</b> under one of your pieces: tap it to move. A <b>red pad</b> under an opponent's piece: tap it to catch it (a raid).</li>
      <li>The ring around a corner shows whose turn it is.</li>
      <li>With several tables, tap a table in the <b>Tables</b> list to watch it, then <b>My table</b> to come back.</li>
    </ul>
    <h3>Tips</h3>
    <ul>
      <li><b>Play for me</b> hands your turns to the computer until you tap <b>I'm back</b> or move yourself.</li>
      <li>People who join mid-round play from the next round. Disconnected players get autopilot after 10 s. Reopen the page to come back.</li>
      <li>Keyboard: <code>R</code> or <code>Space</code> roll · <code>1</code>–<code>4</code> move that piece · <code>A</code> autopilot · <code>B</code> back to my table · <code>T</code> chat.</li>
      <li>Each player picks their own language with the button at the top of the home screen.</li>
    </ul>`,

  // ---------- what the server says about the game ----------
  'err.waitRoundEnd': 'Wait for the round to end',
  'err.roundIsOver': 'The round is over',
  'err.tableDone': 'Your table finished this round',
  'err.rollFirst': 'Roll the die first',
  'err.alreadyRolled': 'You already rolled: move a piece',
  'err.cantMove': 'That piece can\'t move',

};

const fr = {
  // ---------- page ----------
  'home.tagline': 'Un tournoi de Ludo : des tables de 4, nouveaux adversaires à chaque manche, le premier au score gagne.',
  'title.page': 'Ludo Night',
  'title.turn': 'À toi ! · Ludo',

  // ---------- lobby ----------
  'lobby.start': p => `Lancer le tournoi · ${p.n} joueurs`,
  'lobby.oneTable': 'Tout le monde joue à une seule table.',
  'lobby.tables': 'Répartis en {n} tables ({sizes}), remélangées après chaque manche.',

  // ---------- rules (the host picks in the lobby) ----------
  'set.target': 'Score pour gagner',
  'set.target.hint': '1er à sa table : 3 pts, 2e : 2, 3e : 1',
  'set.pieces': 'Pions par joueur',
  'set.pieces.hint': 'Moins de pions, manches plus courtes',
  'set.quick': 'Manches rapides',
  'set.quick.hint': 'Une table s\'arrête quand son premier joueur a rentré tous ses pions',
  'set.turnTimer': 'Chrono par tour',
  'set.turnTimer.hint': 'Le pilote auto joue pour celui qui traîne',
  'set.autoNext': 'Manche suivante automatique',
  'set.autoNext.hint': 'Une courte pause, puis de nouvelles tables',
  'opt.points': '{n} points',
  'opt.pieces': '{n} pions',
  'opt.off': 'Non',
  'opt.seconds': '{n} s',

  'top.round': 'Manche {n} · premier à {target} pts',

  // ---------- the dock: whose turn, what to do, how ----------
  'turn.yours': 'À toi',
  'turn.theirs': 'Tour de {name}',
  'turn.tableDone': 'Table terminée',
  'turn.roundOver': 'Manche terminée',
  'turn.over': 'Tournoi terminé',

  'status.roll': 'Lance le dé',
  'status.move': p => `Avance de ${p.n} case${s(p.n)}`,
  'status.raid': p => `Avance de ${p.n} case${s(p.n)}, ou attrape`,
  'status.autoplay': 'Le pilote auto joue pour toi',
  'status.tableDone': 'Cette table a terminé',
  'status.youPlaced': 'Tu finis {place} : +{points} pts',
  'status.roundOver': 'Manche terminée',
  'status.roundOverHost': 'Manche terminée : lance la suivante quand tu es prêt',
  'status.champion': '{name} gagne le tournoi',
  'status.spectator': 'Tu joues à la prochaine manche',
  'status.waiting': '{name} joue…',

  'explain.needSix': 'Tous tes pions sont dans ton coin : il te faut un 6 pour en sortir un.',
  'explain.roll': 'Lance le dé, puis avance un pion d\'autant de cases.',
  'explain.move': 'Touche un pion sur un socle jaune.',
  'explain.raid': 'Touche le pion marqué en rouge pour l\'attraper, ou avance un de tes pions.',
  'explain.trapped': 'Un pion coincé dans un couloir adverse recule d\'une case à chaque 6 ou 1.',
  'explain.waitTables': 'On attend les autres tables : tout le monde changera d\'adversaires après.',
  'explain.nextRound': 'Nouvelles tables dans un instant : d\'autres adversaires.',
  'explain.sameTable': 'Mêmes joueurs, nouvelles couleurs.',
  'explain.watching': 'Tu regardes une autre table.',

  'autoplay.on': 'Joue pour moi',
  'autoplay.off': 'Je reprends',
  'autoplay.title': 'L\'ordinateur joue à ta place jusqu\'à ce que tu touches « Je reprends » ou que tu joues toi-même',
  'tag.autoplay': 'auto',

  'die.roll': 'LANCER',
  'die.aria': 'Lancer le dé',
  'die.ariaValue': 'Dé : {n}',
  'die.ariaIdle': 'Dé',
  'board.label': 'Plateau de Ludo',

  'bubble.six': 'Six ! Rejoue',
  'bubble.noMove': 'Aucun coup',
  'bubble.threeSixes': 'Trois 6 : tour perdu',
  'bubble.captured': 'Capturé !',
  'bubble.again.capture': 'Capture ! Rejoue',
  'bubble.again.home': 'Arrivé ! Rejoue',

  'piece.you': 'Ton pion {n}',
  'piece.theirs': 'Pion {n} de {name}',
  'piece.home': ', arrivé',
  'piece.move': ', touche pour l\'avancer',
  'piece.raid': ', touche pour l\'attraper',

  // ---------- standings and tables ----------
  'side.standings': 'Classement',
  'side.target': 'premier à {n}',
  'side.atTable': 'table {n}',
  'side.waiting': 'prochaine manche',
  'side.wins': p => `${p.n} table${s(p.n)} gagnée${s(p.n)}`,
  'side.tables': 'Tables',
  'tables.name': 'Table {n}',
  'tables.short': 'T{n}',
  'tables.turn': '{name} joue',
  'tables.won': '{name} a gagné',
  'tables.watch': 'Regarder la table {n}',
  'watch.spectator': 'Tu joues à la prochaine manche. Tu regardes la table {n}.',
  'watch.other': 'Tu regardes la table {n}.',
  'watch.back': 'Ma table',

  // ---------- shouts and toasts ----------
  'fx.youFinished': 'Tous arrivés !',
  'fx.finished': '{name} a terminé !',
  'fx.first': '1re place !',
  'fx.champion': 'CHAMPION !',
  'fx.winner': '{name} gagne !',
  'fx.home': 'ARRIVÉ !',
  'toast.timeout': 'Temps écoulé : le pilote auto a joué pour toi',
  'toast.newTable': p => `Manche ${p.round} : tu joues contre ${p.names}`,
  'toast.placed': 'Tu finis {place} à ta table : +{points} pts',

  // ---------- the log ----------
  'ev.round': p => `La manche ${p.n} commence`,
  'ev.roll': p => (p.me ? `Tu fais un ${p.value}` : `${p.name} fait un ${p.value}`),
  'ev.out': p => (p.me ? 'Tu sors un pion' : `${p.name} sort un pion`),
  'ev.move': p => `${p.me ? 'Tu avances' : `${p.name} avance`} de ${p.steps} case${s(p.steps)}`,
  'ev.raid': p => `${p.me ? 'Tu entres' : `${p.name} entre`} dans le couloir ${p.victimMe ? 'de ton pion' : `de ${p.victim}`} !`,
  'ev.back': p => (p.me ? 'Tu recules d\'une case' : `${p.name} recule d'une case`),
  'ev.backOut': p => (p.me ? 'Tu sors du couloir' : `${p.name} sort du couloir`),
  'ev.capture': p => (p.victimMe ? `${p.name} capture un de tes pions !` : p.me ? `Tu captures un pion de ${p.victim} !` : `${p.name} capture un pion de ${p.victim} !`),
  'ev.home': p => (p.me ? 'Tu rentres un pion' : `${p.name} rentre un pion`),
  'ev.finished': p => (p.me ? `Tu as rentré tous tes pions (${p.place})` : `${p.name} a rentré tous ses pions (${p.place})`),
  'ev.noMove': p => `${p.me ? 'Tu fais' : `${p.name} fait`} un ${p.value} : aucun pion ne peut bouger`,
  'ev.threeSixes': p => `Trois 6 d'affilée : ${p.me ? 'tu perds ton' : `${p.name} perd son`} tour`,
  'ev.again': p => `${p.me ? 'Tu rejoues' : `${p.name} rejoue`}${p.why === 'six' ? ' (six)' : p.why === 'capture' ? ' (capture)' : ' (pion rentré)'}`,
  'ev.timeout': p => (p.me ? 'Tu n\'as plus de temps' : `${p.name} n'a plus de temps`),
  'ev.tableDone': 'Table {table} terminée : {places}',
  'ev.roundOver': p => `Manche ${p.n} terminée`,
  'ev.gameOver': 'Tournoi terminé !',
  'ev.leave': p => (p.me ? 'Tu as quitté la table' : `${p.name} a quitté la table`),

  // ---------- results between rounds and at the end ----------
  'results.round': 'Résultats de la manche {n}',
  'results.youWin': 'Tu gagnes le tournoi !',
  'results.champion': '{name} gagne le tournoi !',
  'results.final': 'Classement final',
  'results.nextIn': 'Manche suivante dans',
  'results.mixed': 'nouvelles tables, nouveaux adversaires',
  'results.nextNow': 'Manche suivante maintenant',
  'results.again': 'Nouveau tournoi',
  'results.lobby': 'Retour au salon',
  'results.noAuto': 'La manche suivante attend {name}.',
  'results.nextHost': 'Lance la manche suivante quand tu es prêt.',
  'res.viewBoard': 'Voir le plateau',
  'res.next': 'Manche suivante',
  'res.score': 'Score',
  'res.wins': 'Tables gagnées',

  // ---------- first game ----------
  'intro.title': 'Le Ludo en 30 secondes',
  'intro.you': 'Tu es {color}. Ton coin est toujours en bas à gauche du plateau.',
  'intro.go': 'On joue !',
  'intro.more': 'Toutes les règles',
  'intro.steps': `
    <li><b>Touche le dé</b> à ton tour. Il faut un <b>6</b> pour sortir un pion de ton coin.</li>
    <li><b>Touche un pion sur un socle jaune</b> pour l'avancer. Les pions font le tour du plateau dans le sens des aiguilles d'une montre, puis montent ton couloir de couleur jusqu'au centre.</li>
    <li><b>Arrête-toi sur un adversaire</b> pour renvoyer son pion dans son coin. Pas sur les cases à étoile : elles sont protégées.</li>
    <li><b>Rejoue</b> après un 6, une capture ou un pion rentré.</li>
    <li><b>Tournoi :</b> ta place à la table rapporte des points (3, 2, 1). Nouvelles tables à chaque manche. Le premier au score visé gagne.</li>`,

  'color.red': 'Rouge',
  'color.green': 'Vert',
  'color.yellow': 'Jaune',
  'color.blue': 'Bleu',
  'place.1': '1er',
  'place.2': '2e',
  'place.3': '3e',
  'place.4': '4e',

  'sys.ludoOn': 'C\'est parti ! Le premier à {target} points gagne.',
  'sys.ludoRound': 'Manche {round} : nouvelles tables !',

  'err.waitRoundEnd': 'Attends la fin de la manche',
  'err.roundIsOver': 'La manche est terminée',
  'err.tableDone': 'Ta table a fini cette manche',
  'err.rollFirst': 'Lance d\'abord le dé',
  'err.alreadyRolled': 'Tu as déjà lancé : avance un pion',
  'err.cantMove': 'Ce pion ne peut pas bouger',

  'rules.title': 'Comment jouer au Ludo',
  'rules.html': `
    <h3>Une manche de Ludo</h3>
    <ul>
      <li>Les pions de chacun commencent dans leur coin. Fais un <b>6</b> pour en sortir un sur ta case de départ.</li>
      <li>Avance un pion du nombre obtenu. Les pions font le tour dans le sens des aiguilles d'une montre, puis montent ton couloir de couleur jusqu'au centre (<b>l'arrivée</b>). Il faut le nombre exact pour arriver.</li>
      <li>Arrête-toi sur un pion adverse pour le <b>capturer</b> : il retourne dans son coin. Les cases de départ et les cases à étoile sont <b>protégées</b>.</li>
      <li><b>Raid :</b> un pion dans son propre couloir n'est pas à l'abri. Fais pile le nombre pour tomber dessus et tu peux l'attraper (ou simplement avancer). Ton pion reste alors dans ce couloir et recule d'une case à chaque <b>6</b> ou <b>1</b> ; le propriétaire du couloir peut l'y capturer.</li>
      <li>Rejoue après un <b>6</b>, une <b>capture</b> ou un pion <b>rentré</b>. Trois 6 d'affilée font perdre le tour.</li>
      <li>S'il n'y a qu'un seul coup possible, il se joue tout seul.</li>
    </ul>
    <h3>Le tournoi</h3>
    <ul>
      <li>Les joueurs sont répartis en tables de 4 maximum.</li>
      <li>Chaque table joue une manche. Les places rapportent <b>3, 2, 1, 0</b> points (à 2 : 3 et 0).</li>
      <li><b>Manches rapides</b> (par défaut) : une table s'arrête quand son premier joueur a rentré tous ses pions ; les autres sont classés selon l'avancée de leurs pions.</li>
      <li>Quand toutes les tables ont fini, tout le monde est <b>replacé</b> pour affronter de nouveaux adversaires.</li>
      <li>Le premier à atteindre le score visé à la fin d'une manche gagne. En cas d'égalité, celui qui a gagné le plus de tables.</li>
    </ul>
    <h3>Lire le plateau</h3>
    <ul>
      <li>Ton coin est toujours en bas à gauche, et tes pions en sont la couleur.</li>
      <li>Un <b>socle jaune</b> sous un de tes pions : touche-le pour l'avancer. Un <b>socle rouge</b> sous un pion adverse : touche-le pour l'attraper (un raid).</li>
      <li>L'anneau autour d'un coin montre à qui c'est le tour.</li>
      <li>À plusieurs tables, touche une table dans la liste <b>Tables</b> pour la regarder, puis <b>Ma table</b> pour revenir.</li>
    </ul>
    <h3>Astuces</h3>
    <ul>
      <li><b>Joue pour moi</b> laisse l'ordinateur jouer tes tours jusqu'à ce que tu touches <b>Je reprends</b> ou que tu joues toi-même.</li>
      <li>Ceux qui arrivent en cours de manche jouent dès la suivante. Les joueurs déconnectés ont le pilote auto après 10 s. Rouvre la page pour revenir.</li>
      <li>Clavier : <code>R</code> ou <code>Espace</code> lancer · <code>1</code>–<code>4</code> avancer ce pion · <code>A</code> pilote auto · <code>B</code> retour à ma table · <code>T</code> discussion.</li>
      <li>Chaque joueur choisit sa langue avec le bouton en haut de l'écran d'accueil.</li>
    </ul>`,
};

const DICTS = { en, fr };
addStrings(DICTS);

export { DICTS };
export { t, has, getLang, setLang, onLangChange, applyStatic } from '../../../shared/i18n.js';
