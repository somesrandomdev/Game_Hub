// Checkers / International Draughts words in English and French — simple, friendly, kid-ready.

import { addStrings, t, has, getLang, setLang, applyStatic, onLangChange } from '../../../shared/i18n.js';

export const DICTS = {
  en: {
    'title.page': 'Checkers Night',
    'title.turn': 'Your turn — Checkers Night',
    'brand.main': 'CHECKERS',
    'home.tagline': 'Bright 10×10 & 8×8 Checkers. Simple taps, big jumps, golden crowns.',
    'lobby.start': 'Start the game',
    'board.label': 'Checkers board',
    'side.match': 'Standings',
    'side.white': 'White',
    'side.black': 'Black',
    'side.pieces': p => `${p.n} left${p.kings ? ` · ${p.kings} king${p.kings === 1 ? '' : 's'}` : ''}`,
    'side.wins': p => (p.n === 1 ? '1 win' : `${p.n} wins`),
    'side.firstTo': p => (p.n === 1 ? '1 game' : `first to ${p.n}`),
    'turn.yours': 'Your turn',
    'turn.capture': 'Jump required!',
    'turn.other': "{name}'s turn",
    'status.pick': 'Move a piece',
    'status.dest': 'Pick where to land',
    'status.capture': 'Jump this piece!',
    'status.maxCapture': 'Take the most pieces!',
    'status.chain': 'Keep jumping!',
    'status.wait': '{name} is thinking…',
    'status.roundOver': 'Round over',
    'status.gameOver': 'Match over',
    'explain.pick': 'Tap a piece on a yellow pad.',
    'explain.dest': 'Tap a glowing circle to move.',
    'explain.capture': 'Tap the red circle to jump.',
    'explain.wait': 'Your pieces are at the bottom.',
    'bubble.capture': 'Got it!',
    'bubble.king': 'King!',
    'draw.meter': p => `King moves without jump: ${p.n} / 25`,
    'btn.resign': 'Give up',
    'confirm.resign': 'Sure? Give up',
    'btn.nextRound': 'Next round',
    'btn.newMatch': 'New match',
    'intro.title': 'How to play',
    'intro.you': 'You are {side}. Your pieces move up.',
    'intro.steps': `
      <li><b>Move forward:</b> tap a piece on a yellow pad. If there is only one spot, it hops right away!</li>
      <li><b>Jump to take:</b> when a red ring shows up, tap it to jump over that piece! (On the 10×10 board, you can jump backward too.)</li>
      <li><b>Get a Crown:</b> reach the top row to make a King. Kings can slide far!</li>
    `,
    'intro.go': "Let's play!",
    'intro.more': 'All rules',
    'res.win': '{name} wins!',
    'res.youWin': 'You win!',
    'res.draw': 'Draw!',
    'res.reason.win': 'No moves left for the opponent',
    'res.reason.resign': 'Opponent gave up',
    'res.reason.repetition': 'Same board repeated 3 times',
    'res.reason.fiftyMoves': '25 king moves without a jump',
    'res.reason.leave': 'Opponent left the table',
    'res.waitHost': 'Waiting for {name}…',
    'res.backLobby': 'Back to lobby',
    'opt.intl': '10×10 (Big board)',
    'opt.classic': '8×8 (Classic)',
    'opt.oneGame': '1 game',
    'opt.wins': p => `First to ${p.n}`,
    'opt.off': 'Off',
    'opt.seconds': p => `${p.n}s`,
    'set.variant': 'Board size',
    'set.variant.hint': '10×10 big board (flying kings, jump back) or 8×8 classic',
    'set.target': 'Match length',
    'set.target.hint': 'Colors swap each round',
    'set.turnTimer': 'Turn timer',
    'set.turnTimer.hint': 'Auto-move when time runs out',
    'err.noPieceHere': 'Pick one of your own pieces',
    'err.illegalMove': 'Cannot move there',
    'err.mustCapture': 'You must jump!',
    'err.mustMaxCapture': 'Take the jump with the most pieces!',
    'err.continueChain': 'Keep jumping with the same piece',
    'err.waitRoundEnd': 'Wait for the round to end',
    'err.roundIsOver': 'The round is over',
    'sys.checkersOn': p => (p.variant === 1 ? 'Checkers 8×8 started!' : 'Checkers 10×10 started!'),
    'ev.roundStart': 'Round {round}: {white} (White) vs {black} (Black)',
    'ev.move': '{name} moved',
    'ev.capture': '{name} jumped a piece',
    'ev.king': '{name} got a King!',
    'ev.roundOver': 'Round over',
    'ev.timeout': '{name} ran out of time — auto-moved',
    'ev.leave': '{name} left the game',
    'rules.html': `
      <h3>10×10 Rules (Big board)</h3>
      <ul>
        <li><b>Setup:</b> 20 pieces each on the green squares. White moves first.</li>
        <li><b>Moves:</b> move 1 square diagonally forward. You can jump forward or backward over an opponent piece right next to you.</li>
        <li><b>Kings:</b> end your turn on the top row to win a golden Crown. Kings can glide and jump far along any diagonal!</li>
        <li><b>Jumps:</b> jumping is required. When more than one jump path exists, pick the one that takes the most pieces.</li>
        <li><b>Winning:</b> take or block all opponent pieces to win. 25 king moves without a jump, or the same board 3 times, is a draw.</li>
      </ul>
      <h3>8×8 Classic</h3>
      <p>12 pieces each, pieces move and jump forward only, kings step 1 square in any diagonal, any jump is allowed, and reaching the top row crowns right away.</p>
    `,
  },
  fr: {
    'title.page': 'Les Dames — Game Night',
    'title.turn': 'À toi — Les Dames',
    'brand.main': 'LES DAMES',
    'home.tagline': 'Plateau 10×10 ou 8×8. Un geste simple, de grands sauts, des couronnes.',
    'lobby.start': 'Lancer la partie',
    'board.label': 'Damier',
    'side.match': 'Score',
    'side.white': 'Blancs',
    'side.black': 'Noirs',
    'side.pieces': p => `${p.n} pion${p.n > 1 ? 's' : ''}${p.kings ? ` · ${p.kings} dame${p.kings > 1 ? 's' : ''}` : ''}`,
    'side.wins': p => (p.n > 1 ? `${p.n} victoires` : `${p.n} victoire`),
    'side.firstTo': p => (p.n === 1 ? '1 manche' : `en ${p.n} pts`),
    'turn.yours': 'À toi',
    'turn.capture': 'Saut obligatoire !',
    'turn.other': 'Tour de {name}',
    'status.pick': 'Avance un pion',
    'status.dest': 'Choisis où aller',
    'status.capture': 'Saute ce pion !',
    'status.maxCapture': 'Prends le plus de pions !',
    'status.chain': 'Saute encore !',
    'status.wait': '{name} réfléchit…',
    'status.roundOver': 'Manche finie',
    'status.gameOver': 'Match fini',
    'explain.pick': 'Touche un pion sur un socle jaune.',
    'explain.dest': 'Touche un rond pour avancer.',
    'explain.capture': 'Touche le rond rouge.',
    'explain.wait': 'Tes pions sont en bas.',
    'bubble.capture': 'Pris !',
    'bubble.king': 'Dame !',
    'draw.meter': p => `Coups de dame sans saut : ${p.n} / 25`,
    'btn.resign': 'Arrêter',
    'confirm.resign': 'Sûr ? Arrêter',
    'btn.nextRound': 'Manche suivante',
    'btn.newMatch': 'Nouveau match',
    'intro.title': 'Comment jouer',
    'intro.you': 'Tu joues les {side}. Tes pions montent.',
    'intro.steps': `
      <li><b>Avance :</b> touche un pion sur un socle jaune. S'il n'a qu'un seul chemin, il saute tout seul !</li>
      <li><b>Saute :</b> quand un rond rouge apparaît, touche-le pour sauter ! (En 10×10, un pion peut aussi manger en arrière.)</li>
      <li><b>Fais une Dame :</b> arrive tout en haut pour gagner une couronne. Elle glisse très loin !</li>
    `,
    'intro.go': "C'est parti !",
    'intro.more': 'Toutes les règles',
    'res.win': '{name} gagne !',
    'res.youWin': 'Tu gagnes !',
    'res.draw': 'Égalité !',
    'res.reason.win': "Plus aucun coup possible pour l'adversaire",
    'res.reason.resign': "L'adversaire a arrêté",
    'res.reason.repetition': 'Position répétée 3 fois',
    'res.reason.fiftyMoves': '25 coups de dame sans saut',
    'res.reason.leave': "L'adversaire a quitté la table",
    'res.waitHost': 'En attente de {name}…',
    'res.backLobby': 'Retour au salon',
    'opt.intl': '10×10 (Grand damier)',
    'opt.classic': '8×8 (Classique)',
    'opt.oneGame': '1 manche',
    'opt.wins': p => `Premier à ${p.n}`,
    'opt.off': 'Désactivé',
    'opt.seconds': p => `${p.n} s`,
    'set.variant': 'Damier',
    'set.variant.hint': '10×10 (dames volantes, saut en arrière) ou 8×8 classique',
    'set.target': 'Durée du match',
    'set.target.hint': 'Les couleurs changent à chaque manche',
    'set.turnTimer': 'Temps par tour',
    'set.turnTimer.hint': "L'ordinateur joue si le temps est fini",
    'err.noPieceHere': 'Choisis un de tes pions',
    'err.illegalMove': 'Case impossible',
    'err.mustCapture': 'Tu dois sauter !',
    'err.mustMaxCapture': 'Choisis le saut qui prend le plus de pions !',
    'err.continueChain': 'Continue à sauter avec le même pion',
    'err.waitRoundEnd': 'Attends la fin de la manche',
    'err.roundIsOver': 'La manche est finie',
    'sys.checkersOn': p => (p.variant === 1 ? 'Dames 8×8 lancées !' : 'Dames 10×10 lancées !'),
    'ev.roundStart': 'Manche {round} : {white} (Blancs) contre {black} (Noirs)',
    'ev.move': '{name} a avancé',
    'ev.capture': '{name} a sauté un pion',
    'ev.king': '{name} a une Dame !',
    'ev.roundOver': 'Manche finie',
    'ev.timeout': '{name} a dépassé le temps — coup auto',
    'ev.leave': '{name} a quitté la partie',
    'rules.html': `
      <h3>Règles 10×10 (Grand damier)</h3>
      <ul>
        <li><b>Départ :</b> 20 pions chacun sur les cases vertes. Les Blancs commencent.</li>
        <li><b>Déplacement :</b> avance d'une case en diagonale. Tu peux sauter en avant ou en arrière par-dessus un pion adverse collé au tien.</li>
        <li><b>Dames :</b> termine ton tour sur la ligne du haut pour gagner une couronne. Une Dame glisse et saute loin en diagonale !</li>
        <li><b>Sauts :</b> sauter est obligatoire. Si plusieurs chemins existent, choisis celui qui prend le plus de pions.</li>
        <li><b>Victoire :</b> prends ou bloque tous les pions adverses. 25 coups de dame sans saut, ou la même position 3 fois, donnent égalité.</li>
      </ul>
      <h3>Classique 8×8</h3>
      <p>12 pions chacun, on avance et on saute seulement en avant, les dames avancent d'une case en diagonale, tous les sauts sont permis, et arriver tout en haut fait une Dame tout de suite.</p>
    `,
  },
};

addStrings(DICTS);

export { t, has, getLang, setLang, applyStatic, onLangChange };
