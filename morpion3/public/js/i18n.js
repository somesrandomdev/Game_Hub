// 3 Pions (Three Men's Morris / Tapatan) words in English and French.

import { addStrings, t, has, getLang, setLang, applyStatic, onLangChange } from '../../../shared/i18n.js';

export const DICTS = {
  en: {
    'title.page': '3 Pions Night',
    'title.turn': 'Your turn! — 3 Pions',
    'brand.main': '3 PIONS',
    'home.tagline': 'Place 3 pawns, slide along the lines, align 3 to win!',
    'lobby.start': 'Start the match',
    'board.label': '3 Pions board',
    'side.players': 'Standings',
    'side.wins': p => (p.n === 1 ? '1 pt' : `${p.n} pts`),
    'side.firstTo': p => (p.n === 1 ? '1 round' : `first to ${p.n}`),
    'side.left': p => (p.n ? `${p.n} left` : 'All 3 on board'),
    'turn.yours': 'Your turn',
    'turn.other': "{name}'s turn",
    'status.place': 'Place a pawn',
    'status.pick': 'Slide a pawn',
    'status.dest': 'Pick where to slide',
    'status.wait': '{name} is playing…',
    'status.roundOver': 'Round over',
    'status.gameOver': 'Match over',
    'explain.place': 'Tap any open circle.',
    'explain.pick': 'Tap a pawn on a yellow pad.',
    'explain.dest': 'Tap a yellow circle.',
    'explain.wait': 'Watch for 2 in a row!',
    'bubble.line': '3 in a row!',
    'btn.nextRound': 'Next round',
    'btn.newMatch': 'New match',
    'intro.title': '3 Pions in 10 seconds',
    'intro.you': 'These are your 3 pawns. Align 3 to win!',
    'intro.steps': `
      <li><b>Place:</b> tap any open circle until all 3 pawns are down.</li>
      <li><b>Slide:</b> tap a pawn on a yellow pad to slide it along a line.</li>
      <li><b>Win:</b> line up 3 pawns in a row to score a point!</li>
    `,
    'intro.go': "Let's play!",
    'intro.more': 'Full rules',
    'res.win': '{name} wins!',
    'res.youWin': 'You win!',
    'res.draw': 'Draw!',
    'res.reason.line': 'Three in a row!',
    'res.reason.blocked': 'Opponent has no legal moves',
    'res.reason.repetition': 'Threefold repetition',
    'res.reason.limit': '40 moves without a winner',
    'res.reason.leave': 'Opponent left the table',
    'res.waitHost': 'Waiting for {name} to start the next round…',
    'res.backLobby': 'Back to lobby',
    'opt.oneRound': '1 round',
    'opt.wins': p => `First to ${p.n}`,
    'opt.off': 'Off',
    'opt.seconds': p => `${p.n}s`,
    'set.target': 'Match target',
    'set.target.hint': 'First player alternates each round',
    'set.diagonals': 'Center diagonals',
    'set.diagonals.hint': 'Official lines through the center (off = grid only)',
    'set.turnTimer': 'Turn timer',
    'set.turnTimer.hint': 'Autopilot plays if time runs out',
    'err.badNode': 'Invalid board spot',
    'err.spotTaken': 'That spot is already taken',
    'err.notPlacing': 'All 3 pawns are placed — slide one instead',
    'err.notMoving': 'Place all 3 of your pawns first',
    'err.notYourPiece': 'Tap one of your own pawns',
    'err.notAdjacent': 'Slide along a line to a neighbor spot',
    'err.m3RoundOver': 'The round is over',
    'err.m3WaitRound': 'Wait for the round to end',
    'sys.morpionOn': p => `3 Pions started! First to ${p.target}.`,
    'ev.roundStart': 'Round {round} — {first} starts',
    'ev.place': '{name} placed a pawn',
    'ev.move': '{name} slid a pawn',
    'ev.roundOver': 'Round over',
    'ev.timeout': '{name} timed out — autopilot played',
    'ev.leave': '{name} left the match',
    'rules.html': `
      <h3>Official rules — 3 Pions (Three Men's Morris / Tapatan)</h3>
      <ul>
        <li><b>3 pawns each:</b> played on a 3×3 board of 9 connected circles.</li>
        <li><b>Phase 1 — Place:</b> take turns placing your 3 pawns on any open circle. Aligning 3 in a row wins right away!</li>
        <li><b>Phase 2 — Slide:</b> once all 6 pawns are placed, take turns sliding 1 pawn along a line to a neighboring open circle (no jumping).</li>
        <li><b>Winning:</b> align 3 pawns in a row, column, or diagonal (when on), or trap your opponent, to score 1 point.</li>
        <li><b>Draw:</b> repeating the exact same board 3 times (or 40 slides without a win) draws the round.</li>
      </ul>
    `,
  },
  fr: {
    'title.page': '3 Pions — Game Night',
    'title.turn': 'À toi ! — 3 Pions',
    'brand.main': '3 PIONS',
    'home.tagline': 'Pose 3 pions, glisse le long des lignes, aligne-en 3 !',
    'lobby.start': 'Lancer la partie',
    'board.label': 'Plateau 3 Pions',
    'side.players': 'Classement',
    'side.wins': p => (p.n > 1 ? `${p.n} pts` : `${p.n} pt`),
    'side.firstTo': p => (p.n === 1 ? '1 manche' : `en ${p.n} pts`),
    'side.left': p => (p.n === 1 ? '1 restant' : p.n ? `${p.n} restants` : 'Tous posés'),
    'turn.yours': 'À toi',
    'turn.other': 'Tour de {name}',
    'status.place': 'Pose un pion',
    'status.pick': 'Glisse un pion',
    'status.dest': 'Choisis où glisser',
    'status.wait': '{name} joue…',
    'status.roundOver': 'Manche terminée',
    'status.gameOver': 'Match terminé',
    'explain.place': 'Touche un rond libre.',
    'explain.pick': 'Touche un pion sur un socle jaune.',
    'explain.dest': 'Touche un rond doré.',
    'explain.wait': 'Surveille les lignes de 2 !',
    'bubble.line': 'Aligné !',
    'btn.nextRound': 'Manche suivante',
    'btn.newMatch': 'Nouveau match',
    'intro.title': '3 Pions en 10 secondes',
    'intro.you': 'Voici tes 3 pions. Aligne-en 3 pour gagner !',
    'intro.steps': `
      <li><b>Pose :</b> touche un rond libre jusqu'à poser tes 3 pions.</li>
      <li><b>Glisse :</b> touche un pion sur un socle jaune pour le glisser sur une ligne.</li>
      <li><b>Gagne :</b> aligne 3 pions pour marquer 1 point !</li>
    `,
    'intro.go': "C'est parti !",
    'intro.more': 'Règles complètes',
    'res.win': '{name} gagne !',
    'res.youWin': 'Tu gagnes !',
    'res.draw': 'Match nul !',
    'res.reason.line': 'Trois pions alignés !',
    'res.reason.blocked': "L'adversaire est bloqué",
    'res.reason.repetition': 'Triple répétition de la position',
    'res.reason.limit': '40 coups sans vainqueur',
    'res.reason.leave': "L'adversaire a quitté la table",
    'res.waitHost': 'En attente de {name} pour la manche suivante…',
    'res.backLobby': 'Retour au salon',
    'opt.oneRound': '1 manche',
    'opt.wins': p => `Premier à ${p.n}`,
    'opt.off': 'Désactivé',
    'opt.seconds': p => `${p.n} s`,
    'set.target': 'Score pour gagner',
    'set.target.hint': 'Le premier joueur alterne à chaque manche',
    'set.diagonals': 'Diagonales centrales',
    'set.diagonals.hint': 'Lignes officielles par le centre (désactivé = grille simple)',
    'set.turnTimer': 'Temps par tour',
    'set.turnTimer.hint': "L'ordinateur joue si le temps expire",
    'err.badNode': 'Position invalide sur le plateau',
    'err.spotTaken': 'Ce rond est déjà pris',
    'err.notPlacing': 'Tes 3 pions sont posés — glisse-en un',
    'err.notMoving': "Pose d'abord tes 3 pions",
    'err.notYourPiece': 'Touche un de tes pions',
    'err.notAdjacent': 'Glisse sur une ligne vers un rond voisin libre',
    'err.m3RoundOver': 'La manche est terminée',
    'err.m3WaitRound': 'Attends la fin de la manche',
    'sys.morpionOn': p => `3 Pions lancé ! Premier à ${p.target}.`,
    'ev.roundStart': 'Manche {round} — {first} commence',
    'ev.place': '{name} a posé un pion',
    'ev.move': '{name} a glissé un pion',
    'ev.roundOver': 'Manche terminée',
    'ev.timeout': "{name} a dépassé le temps — l'ordinateur a joué",
    'ev.leave': '{name} a quitté la partie',
    'rules.html': `
      <h3>Règles officielles — Jeu des 3 Pions (Marelle / Tapatan)</h3>
      <ul>
        <li><b>3 pions chacun :</b> sur un plateau de 9 ronds reliés par des lignes.</li>
        <li><b>Phase 1 — Pose :</b> placez vos 3 pions à tour de rôle sur un rond libre. Aligner 3 pions dès la pose fait gagner tout de suite !</li>
        <li><b>Phase 2 — Glisse :</b> une fois les 6 pions posés, glissez 1 pion le long d'une ligne vers un rond voisin libre (sans sauter).</li>
        <li><b>Victoire :</b> aligner 3 pions en ligne, colonne ou diagonale (si activées), ou bloquer l'adversaire, rapporte 1 point.</li>
        <li><b>Match nul :</b> répéter 3 fois exactement la même position (ou 40 coups sans vainqueur) annule la manche.</li>
      </ul>
    `,
  },
};

addStrings(DICTS);

export { t, has, getLang, setLang, applyStatic, onLangChange };
