// UNO's own words, in English and in French.
// Values are strings with {placeholders} or functions of params (for plurals & grammar).
// HTML is only produced by a few keys (rules, log lines); callers escape names first.
// Everything the three games share (the home and lobby screens, the chat, the menu, what the
// server can say) lives in shared/i18n.js.

import { addStrings } from '../../../shared/i18n.js';

const s = n => (n === 1 ? '' : 's');

const COLOR_EN = { red: 'red', yellow: 'yellow', green: 'green', blue: 'blue', pink: 'pink', teal: 'teal', orange: 'orange', purple: 'purple' };
const COLOR_FR = { red: 'rouge', yellow: 'jaune', green: 'vert', blue: 'bleu', pink: 'rose', teal: 'turquoise', orange: 'orange', purple: 'violet' };
const COLOR_FR_F = { red: 'rouge', yellow: 'jaune', green: 'verte', blue: 'bleue', pink: 'rose', teal: 'turquoise', orange: 'orange', purple: 'violette' };
const cap = str => str.charAt(0).toUpperCase() + str.slice(1);
const ordFr = n => (Number(n) === 1 ? '1er' : `${n}e`);
const ordEn = n => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;

const en = {
  // ---------- page ----------
  'home.tagline': 'Play with friends, side by side or miles apart. Share a code and play.',
  'title.page': 'UNO Night',
  'title.turn': 'Your turn! · UNO',

  // ---------- lobby ----------
  'lobby.start': p => `Start the game · ${p.n} players`,
  'confirm.draw': 'Draw anyway?',
  'rotate.title': 'Turn your phone sideways',
  'rotate.text': 'The table gets bigger and your cards are easier to play.',
  'rotate.lock': 'Play sideways',
  'rotate.skip': 'Keep it upright',
  'rotate.manual': 'Turn your phone sideways (and check that auto-rotate is on)',

  // ---------- settings ----------
  'set.startCards': 'Starting hand',
  'set.targetScore': 'Play to',
  'set.targetScore.hint': 'Points needed to win the game',
  'set.turnTimer': 'Turn timer',
  'set.turnTimer.hint': 'Autopilot moves when time runs out',
  'set.unoPenalty': 'Forgot UNO penalty',
  'set.stacking': 'Stacking',
  'set.stacking.hint': 'Answer +2 with +2/+4, and +4 with +4',
  'set.challenge': 'Challenge +4',
  'set.challenge.hint': 'Call out an illegal Wild Draw Four (off while stacking)',
  'set.drawUntilPlayable': 'Draw until playable',
  'set.drawUntilPlayable.hint': 'Keep drawing until you can play',
  'set.forcePlay': 'Forced play',
  'set.forcePlay.hint': 'A playable drawn card must be played',
  'set.blank': 'Turn on the blank card',
  'set.blank.hint': '4 wild cards with a house rule you pick (classic deck)',
  'set.blankRule': 'Blank card rule',
  'set.blankRule.hint': 'What a blank card does when it is played',
  'blank.choice': 'Player\'s choice',
  'blank.draw20': '+20 on a player',
  'blank.allDraw4': 'Everyone else draws 4',
  'blank.shuffleHands': 'Shuffle every hand together',
  'blank.swapWith': 'Swap hands',
  'blank.rotateHands': 'Every hand moves along',
  'blank.again': 'Play again',
  'blank.choice.desc': 'Whoever plays it picks one of the effects',
  'blank.draw20.desc': 'The player you pick draws 20 cards',
  'blank.allDraw4.desc': 'Only you get away: every opponent takes 4 cards',
  'blank.swapWith.desc': 'Trade your hand with the player you pick',
  'blank.rotateHands.desc': 'Every hand passes to the next player',
  'blank.shuffleHands.desc': 'All hands are mixed and dealt back out',
  'blank.again.desc': 'Everyone else is skipped: you go again',
  'set.jumpIn': 'Jump-in',
  'set.jumpIn.hint': 'Play an identical card out of turn',
  'set.flip': 'UNO Flip',
  'set.flip.hint': 'Two-sided cards: a Flip card turns everything over to the nasty dark side',
  'set.challengeColor': 'Challenge Draw Color',
  'set.challengeColor.hint': 'A Wild Draw Color can be challenged like a +4',
  'set.multiPlay': 'Multi-card play',
  'set.multiPlay.hint': 'Play several cards with the same number or symbol at once, any colors',
  'set.lastStanding': 'Last one standing',
  'set.lastStanding.hint': 'Going out doesn\'t end the round: the last player holding cards loses',
  'set.bonuses': 'Bonus points',
  'set.bonuses.hint': 'Catch someone +10, combos of 3+ cards, go out on an action card +20, win streaks',
  'set.unoLastCard': 'UNO on the last card',
  'set.unoLastCard.hint': 'The UNO! button only shows once you hold a single card',
  'bonus.catch': 'Caught them',
  'bonus.combo': 'Combo',
  'bonus.finish': 'Action finish',
  'bonus.streak': 'Win streak',
  'opt.cards': p => `${p.n} cards`,
  'opt.oneRound': 'One round',
  'opt.points': '{n} pts',
  'opt.off': 'Off',
  'opt.seconds': '{n} sec',

  // ---------- table ----------
  'game.roundTarget': 'Round {n} · first to {target}',
  'game.roundSingle': 'Round {n} · winner takes all',
  'pile.draw': 'Draw pile',
  'pile.discard': 'Discard pile',
  'pile.left': '{n} left',
  'strip.title': 'Order of play',
  'strip.now': 'playing',
  'strip.next': 'next',
  'dir.cw': 'Clockwise',
  'dir.ccw': 'Counter-clockwise',
  'seat.place': p => `${ordEn(p.n)} · out`,
  'seat.placeShort': p => ordEn(p.n),
  'seat.score': '{n} pts',
  'seat.now': 'Playing',
  'seat.next': 'Next',
  'seat.catch': 'Catch!',
  'seat.joinsNext': 'joins next round',
  'seat.dealer': 'Deals this round',
  'me.spectating': 'spectating',
  'me.you': 'You',
  'me.out': p => `Out · ${ordEn(p.place)} · ${p.pts} pts`,
  'me.meta': p => `${p.n} cards · ${p.pts} pts`,
  'btn.uno': 'UNO!',
  'btn.unoDone': 'UNO',
  'btn.unoArmed': 'UNO ready',
  'btn.takeUntil': 'Draw until {color}',
  'btn.accept': 'Accept +{n}',
  'btn.take': 'Take +{n}',
  'btn.draw': 'Draw',
  'btn.pass': 'Pass',
  'btn.challenge': 'Challenge!',
  'sort.color': 'Color',
  'sort.value': 'Number',
  'sort.none': 'Draw order',
  'sort.title': 'Sort: {mode}',

  'status.roundOverHost': 'Round over: deal the next one when you are ready',
  'status.gameOverHost': 'Game over: play again?',
  'status.spectating': 'Spectating · {name}\'s turn',
  'status.challenge': '{card}! Accept or challenge?',
  'status.stack': 'Stack a draw card or take {n}!',
  'status.drawnPass': 'Play the card you drew, or pass',
  'status.drawnForced': 'You must play the card you drew',
  'status.yourTurn': 'Your turn!',
  'status.thenNext': ' Next: {name}',
  'status.youNext': ' · you\'re next!',
  'status.youIn': ' · you play in {n} turns',
  'status.noMatch': 'Your turn: no match, draw a card',
  'status.theirTurn': '{name}\'s turn',
  'status.away': ' (away, autopilot)',
  'status.finished': p => `You\'re out (${ordEn(p.place)}) · {name}'s turn`.replace('{name}', p.name),


  // ---------- events ----------
  'ev.skipped': '⊘ Skipped',
  'ev.reverse': '⇄ Reverse!',
  'ev.flip': 'FLIP!',
  'ev.caught': 'Caught!',
  'ev.jumpIn': 'Jump-in!',
  'ev.iWin': 'I win!',
  'ev.out': 'Out!',
  'ev.lastOne': 'Last one!',
  'toast.caught': '{by} caught {who} without UNO! +{n}',
  'toast.caughtMe': '{by} caught you without UNO! +{n}',
  'toast.youCaught': 'You caught {who} without UNO! +{n}',
  'toast.challengeOk': 'Challenge! {a} vs {b}: bluff caught (+4)',
  'toast.challengeBad': 'Challenge! {a} vs {b}: it was legal (+6)',
  'toast.swap': 'Hand swap: {a} and {b}',
  'toast.rotate': 'Every hand moves along',
  'toast.blank': '{name}\'s blank card: {effect}',
  'toast.blank.draw20': '{name} hits {target} with +20!',
  'toast.blankMe': 'Your blank card: {effect}',
  'toast.blankMe.draw20': 'You hit {target} with +20!',
  'toast.blankHitMe.draw20': '{name} hits you with +20!',
  'toast.swapMe': 'You swap hands with {b}',
  'toast.swapHitMe': '{a} swaps hands with you',
  'toast.timeoutMe': 'Time\'s up! Autopilot played for you',
  'toast.timeout': '{name} ran out of time',
  'toast.reshuffle': 'Discard pile shuffled back into the deck',
  'toast.roundStart': 'Round {n}: new seats, new deal!',
  'toast.abandoned': 'Not enough players left to continue',
  'toast.bonus': '{label}: +{pts} pts',
  'toast.finishedMe': p => `You\'re out in ${ordEn(p.place)}! +{p.pts} pts`,
  'toast.finished': p => `${p.name} is out (${ordEn(p.place)})`,

  // ---------- log ----------
  'log.play': p => `${p.who} played <b>${p.card}</b>${p.color ? ` as ${p.color}` : ''}`,
  'log.draw': p => `${p.who} drew ${p.n} card${s(p.n)}${p.reason}`,
  'log.reason.draw2': ' (+2)',
  'log.reason.wild4': ' (+4)',
  'log.reason.draw1': ' (+1)',
  'log.reason.draw5': ' (+5)',
  'log.reason.wild2': ' (+2)',
  'log.reason.wildColor': ' (draw color)',
  'log.reason.caught': ' (forgot UNO)',
  'log.reason.challenge': ' (challenge)',
  'log.reason.blank': ' (blank card)',
  'log.flip': p => `<b>Flip!</b> ${p.dark ? 'Dark' : 'Light'} side up, ${p.color}`,
  'log.pass': p => `${p.who} passed`,
  'log.skip': p => (p.me ? 'You were skipped' : `${p.who} was skipped`),
  'log.reverse': 'Direction reversed',
  'log.uno': p => `<b>${p.who} called UNO!</b>`,
  'log.caught': p => (p.byMe ? `You caught ${p.who} without UNO` : p.whoMe ? `${p.by} caught you without UNO` : `${p.by} caught ${p.who} without UNO`),
  'log.challenge': p => `${p.who} challenged ${p.target}: ${p.ok ? 'bluff caught' : 'it was legal'}`,
  'log.swap': p => (p.me ? `You swapped hands with ${p.target}` : p.targetMe ? `${p.who} swapped hands with you` : `Hand swap: ${p.who} and ${p.target}`),
  'log.rotate': 'All hands rotated',
  'log.blank': p => (p.me ? `You target ${p.target}` : p.targetMe ? `${p.who} targets you` : `${p.who} targets ${p.target}`),
  'log.shuffleHands': 'All hands shuffled and dealt back',
  'log.jumpIn': p => `${p.who} jumped in!`,
  'log.timeout': p => `${p.who} ran out of time`,
  'log.reshuffle': 'Deck reshuffled',
  'log.roundStart': '<b>Round {n}</b>, {dealer} dealt. First card: {card}',
  'log.roundOver': p => `<b>${p.who} won the round</b> (+${p.pts} pts)${p.over ? '. Game over!' : ''}`,
  'log.finished': p => `<b>${p.me ? 'You\'re' : `${p.who} is`} out</b> ${ordEn(p.place)} (+${p.pts} pts)`,
  'log.lastOne': p => `<b>${p.me ? 'You\'re' : `${p.who} is`} the last one holding cards</b> (0 pts)${p.over ? '. Game over!' : ''}`,
  'log.bonus': p => `${p.who} · ${p.label} +${p.pts}`,
  'log.abandoned': 'Game ended: not enough players',
  'log.leave': 'A player left the game',

  // ---------- can't play ----------
  'reason.notTurnJump': 'Not your turn (jump-in needs the exact same card)',
  'reason.notTurn': 'Not your turn',
  'reason.onlyDrawn': 'You can only play the card you just drew',
  'reason.stack': 'Stack a draw card or take {n}',
  'reason.take': 'Take the {n} cards',
  'reason.takeUntil': 'Draw until you get a {color} card',
  'reason.noMatch': '{card} doesn\'t match: play {color} or a {value}',

  // ---------- pickers ----------
  'picker.inHand': '{n} in hand',
  'cards.count': p => `${p.n} card${s(p.n)}`,
  'modal.pickColor': 'Pick a color',
  'modal.pickColorFlip': 'A wild turned up: pick its color',
  'modal.swapWith': 'Swap hands with…',
  'modal.pickBlank': 'What does your blank card do?',
  'modal.draw20Who': 'Who draws 20?',
  'err.pickBlank': 'Pick what the blank card does',

  // ---------- results ----------
  'res.gameOverTitle': 'Game over',
  'res.notEnough': 'Not enough players left to keep going.',
  'res.youWinGame': 'You win the game!',
  'res.winsGame': '{name} wins the game!',
  'res.youWonRound': 'You won round {n}!',
  'res.wonRound': '{name} won round {n}!',
  'res.final': 'Final score: {pts} points',
  'res.targetSuffix': ' (target {target})',
  'res.roundSub': '+{pts} points · first to {target} wins',
  'res.lastSub': '{name} kept cards to the end: 0 points · first to {target} wins',
  'res.viewTable': 'View table',
  'res.lobby': 'Back to lobby',
  'res.again': 'Play again',
  'res.next': 'Next round',
  'res.waitNew': 'Waiting for {name} to start a new game…',
  'res.waitNext': 'Waiting for {name} to deal the next round…',
  'res.youSuffix': ' (you)',
  'res.out': 'out!',
  'sb.subTarget': 'Round {n} · first to {target} points',
  'sb.subSingle': 'Round {n} · one round decides it',
  'sb.rules': 'House rules: {list} · UNO penalty {n}',
  'sb.classic': 'classic',
  'sb.timer': ' · {n}s timer',

  // ---------- cards ----------
  'color.red': 'red',
  'color.yellow': 'yellow',
  'color.green': 'green',
  'color.blue': 'blue',
  'color.pink': 'pink',
  'color.teal': 'teal',
  'color.orange': 'orange',
  'color.purple': 'purple',
  'value.skip': 'Skip',
  'value.reverse': 'Reverse',
  'value.draw2': 'Draw Two',
  'value.wild': 'Wild',
  'value.wild4': 'Wild Draw Four',
  'value.draw1': 'Draw One',
  'value.draw5': 'Draw Five',
  'value.wild2': 'Wild Draw Two',
  'value.wildColor': 'Wild Draw Color',
  'value.skipAll': 'Skip Everyone',
  'value.flip': 'Flip',
  'value.blank': 'blank card',
  cardName: ({ color, value }) => {
    const wild = { wild: 'Wild', wild4: 'Wild Draw Four', wild2: 'Wild Draw Two', wildColor: 'Wild Draw Color', blank: 'Blank card' }[value];
    if (wild) return wild;
    const v = { skip: 'Skip', reverse: 'Reverse', draw2: 'Draw Two', draw1: 'Draw One', draw5: 'Draw Five', skipAll: 'Skip Everyone', flip: 'Flip' }[value] || value;
    return `${cap(COLOR_EN[color])} ${v}`;
  },

  // ---------- UNO Flip ----------
  'side.light': 'Light side',
  'side.dark': 'Dark side',
  'flip.backsTitle': 'The other side of their cards',
  'flip.backsOf': '{name}\'s cards, seen from your side',
  'flip.peek': 'Other side',
  'flip.peekTitle': 'See the other side of your cards (only you can see it)',
  'flip.peeking': 'Other side: tap a card to go back',

  // ---------- multi-card play ----------
  'multi.hint': 'Add more “{v}” cards, or press Play',
  'multi.play': p => `Play ${p.n} card${s(p.n)}`,

  // ---------- what the server says about UNO ----------
  'sys.gameOn': p => (p.target ? `Game on! First to ${p.target} points.` : 'Game on! One round decides it.'),

  // ---------- rules ----------
  'rules.html': `
    <h3>Basics</h3>
    <p>Match the top card by <b>color</b> or <b>number/symbol</b>, or play a <b>Wild</b>. Can't (or don't want to)? Draw a card. If it's playable you may play it right away. First to empty their hand wins the round and scores the cards left in the other players' hands, divided by the square root of the number of opponents (numbers = face value, action cards = 20, wilds = 50), so a game lasts about as long with 3 players as with 10.</p>
    <h3>Action cards</h3>
    <ul>
      <li><b>Skip</b>: the next player loses their turn.</li>
      <li><b>Reverse</b>: direction flips (with 2 players it acts like Skip).</li>
      <li><b>Draw Two</b>: the next player draws 2 and loses their turn.</li>
      <li><b>Wild</b>: choose the next color.</li>
      <li><b>Wild Draw Four</b>: choose the color, the next player draws 4 and loses their turn. It's only <i>legal</i> if you have no card of the current color. The victim may <b>challenge</b>: if you bluffed, you draw 4; if you were honest, they draw 6.</li>
    </ul>
    <h3>Bonus points (on by default)</h3>
    <ul>
      <li>Catch someone who forgot UNO: <b>+10</b></li>
      <li>Play 3 or more cards at once: <b>+5 per card</b></li>
      <li>Go out on an action card or a wild: <b>+20</b></li>
      <li>Win rounds in a row: <b>+10</b>, <b>+20</b>, then <b>+30</b> for each win after that</li>
    </ul>
    <h3>UNO!</h3>
    <p>Hit <b>UNO!</b> when you're down to 2 cards (before playing) or right after you drop to 1 (with the <b>UNO on the last card</b> rule: only once you're down to 1). If you forget, anyone can hit <b>Catch!</b> on you before the next player acts, and you draw a penalty.</p>
    <h3>UNO Flip (host picks it in the lobby)</h3>
    <p>Every card has a <b>light side</b> and a <b>dark side</b>. You play the light side first. You see the side of your cards that's in play, and everyone else sees their other side, so watch what your opponents are holding! Tap a player to see their cards up close.</p>
    <ul>
      <li><b>Flip</b>: every card turns over: hands, deck and discard pile. If a wild turns up on top, you pick its color.</li>
      <li>Light side: <b>Draw One</b> (the next player draws 1 and loses their turn) and <b>Wild Draw Two</b> (choose the color, the next player draws 2 and loses their turn; can be challenged like a +4).</li>
      <li>Dark side: <b>Draw Five</b> (the next player draws 5 and loses their turn), <b>Skip Everyone</b> (you play again) and <b>Wild Draw Color</b> (choose a color, the next player draws until they get that color and loses their turn). It can't be challenged, unless the host turns on <b>Challenge Draw Color</b>.</li>
      <li>Scoring: Draw One 10, Draw Five / Reverse / Skip / Flip 20, Skip Everyone 30, Wild 40, Wild Draw Two 50, Wild Draw Color 60.</li>
    </ul>
    <h3>House rules (host picks in the lobby)</h3>
    <ul>
      <li><b>Multi-card play</b>: play several cards with the same number or symbol in one go, whatever their colors (e.g. four 1s). Only the first has to match; the last one sets the color. Action cards add up: two +2s make +4, two Skips skip two players.</li>
      <li><b>Last one standing</b>: emptying your hand doesn't end the round, you just sit out. The round ends when only one player still has cards, and they score 0. Points go by place: 100 for the first one out, down to 0 for the last (with 5 players: 100, 75, 50, 25, 0).</li>
      <li><b>Stacking</b>: answer a +2 with a +2 or +4, or a +4 with a +4. The penalty grows until someone can't stack.</li>
      <li><b>Draw until playable</b>: keep drawing until you get a card you can play.</li>
      <li><b>Forced play</b>: if the drawn card is playable, you must play it.</li>
      <li><b>Blank cards</b>: wild cards with a rule the host picks (+20 on the player you pick, everyone else draws 4, swap hands with a player of your choice, every hand moves along in the direction of play, shuffle all hands together, play again), or that the player picks when playing one.</li>
      <li><b>Jump-in</b>: holding the exact same card (color and number) as the top card? Play it any time, even out of turn. Play continues from you.</li>
      <li><b>Turn timer</b>: when time runs out, autopilot moves for you.</li>
    </ul>
    <h3>Tips</h3>
    <ul>
      <li>If someone disconnects, autopilot plays for them after 10s. Reopen the page to come back.</li>
      <li>Add bots to fill the table or to practice solo.</li>
      <li>Tap <b>Sort</b> to switch between sorting by color, by number, or the order you drew.</li>
      <li>Each player picks their own language with the button at the top of the home screen.</li>
    </ul>`,

  // ---------- what the server says about the game ----------
  'err.roundIsOver': 'The round is over',
  'err.waitRoundEnd': 'Wait for the round to end',
  'err.noCard': 'You don\'t have that card',
  'err.onlyDrawn': 'Play the card you drew (or pass)',
  'err.stackOrTake': p => `Stack a +2 or a +4, or take ${p.count} cards`,
  'err.noMatch': 'That card doesn\'t match',
  'err.pickColor': 'Pick a color for the wild card',
  'err.pickTarget': 'Pick a player to swap hands with',
  'err.playOrPass': 'Play the card you drew, or pass',
  'err.drawFirst': 'Draw a card first',
  'err.forcedPlay': 'Force play is on: you must play the card you drew',
  'err.nothingToChallenge': 'There is nothing to challenge',
  'err.unoTooMany': 'Call UNO only when one play leaves you a single card',
  'err.oneCardOnly': 'Multi-card play is off: one card at a time',
  'err.sameValueOnly': 'Cards played together must share a number or a symbol',
  'err.catchSelf': 'You can\'t catch yourself: say UNO!',
  'err.tooLate': 'Too late!',
  'err.tooEarly': 'Give them a second to say UNO!',

};

const fr = {
  // ---------- page ----------
  'home.tagline': 'Joue avec tes amis, côte à côte ou à distance. Partage un code et joue.',
  'title.page': 'UNO Night',
  'title.turn': 'À toi de jouer ! · UNO',

  // ---------- salon ----------
  'lobby.start': p => `Lancer la partie · ${p.n} joueurs`,
  'confirm.draw': 'Piocher quand même ?',
  'rotate.title': 'Tourne ton téléphone',
  'rotate.text': 'La table est plus grande et tes cartes plus faciles à jouer.',
  'rotate.lock': 'Jouer en paysage',
  'rotate.skip': 'Rester en portrait',
  'rotate.manual': 'Tourne ton téléphone (et vérifie que la rotation auto est activée)',

  // ---------- réglages ----------
  'set.startCards': 'Cartes au départ',
  'set.targetScore': 'Partie en',
  'set.targetScore.hint': 'Points nécessaires pour gagner la partie',
  'set.turnTimer': 'Chrono par tour',
  'set.turnTimer.hint': 'Le pilote auto joue quand le temps est écoulé',
  'set.unoPenalty': 'Pénalité oubli du UNO',
  'set.stacking': 'Cumul',
  'set.stacking.hint': 'Réponds à un +2 par un +2/+4, et à un +4 par un +4',
  'set.challenge': 'Contester le +4',
  'set.challenge.hint': 'Dénonce un +4 joué illégalement (désactivé avec le cumul)',
  'set.drawUntilPlayable': 'Piocher jusqu\'à pouvoir jouer',
  'set.drawUntilPlayable.hint': 'Continue de piocher tant que tu ne peux pas jouer',
  'set.forcePlay': 'Jeu obligatoire',
  'set.forcePlay.hint': 'Une carte piochée jouable doit être jouée',
  'set.blank': 'Activer la carte vierge',
  'set.blank.hint': '4 jokers avec la règle maison de ton choix (jeu classique)',
  'set.blankRule': 'Règle des cartes vierges',
  'set.blankRule.hint': 'Ce que fait une carte vierge quand on la joue',
  'blank.choice': 'Au choix du joueur',
  'blank.draw20': '+20 sur un joueur',
  'blank.allDraw4': 'Tous les autres piochent 4',
  'blank.shuffleHands': 'Toutes les mains mélangées',
  'blank.swapWith': 'Échanger sa main',
  'blank.rotateHands': 'Toutes les mains tournent',
  'blank.again': 'Rejouer',
  'blank.choice.desc': 'Celui qui la joue choisit un des effets',
  'blank.draw20.desc': 'Le joueur de ton choix pioche 20 cartes',
  'blank.allDraw4.desc': 'Toi seul y échappes : chaque adversaire prend 4 cartes',
  'blank.swapWith.desc': 'Échange ta main avec le joueur de ton choix',
  'blank.rotateHands.desc': 'Chaque main passe au joueur suivant',
  'blank.shuffleHands.desc': 'Toutes les mains sont mélangées puis redistribuées',
  'blank.again.desc': 'Tous les autres passent : tu rejoues',
  'set.jumpIn': 'Interception',
  'set.jumpIn.hint': 'Joue une carte identique même hors de ton tour',
  'set.flip': 'UNO Flip',
  'set.flip.hint': 'Cartes à deux faces : une carte Flip retourne tout vers le redoutable côté obscur',
  'set.challengeColor': 'Contester la Pioche Couleur',
  'set.challengeColor.hint': 'Le Joker Pioche Couleur peut être contesté comme un +4',
  'set.multiPlay': 'Pose multiple',
  'set.multiPlay.hint': 'Pose d\'un coup plusieurs cartes du même chiffre ou symbole, toutes couleurs',
  'set.lastStanding': 'Dernier survivant',
  'set.lastStanding.hint': 'Vider sa main ne finit pas la manche : le dernier à avoir des cartes perd',
  'set.bonuses': 'Points bonus',
  'set.bonuses.hint': 'Contre-UNO +10, combos de 3 cartes ou plus, finir sur une carte action +20, séries de victoires',
  'set.unoLastCard': 'UNO à la dernière carte',
  'set.unoLastCard.hint': 'Le bouton UNO n\'apparaît que quand il te reste une seule carte',
  'bonus.catch': 'Contre-UNO réussi',
  'bonus.combo': 'Combo',
  'bonus.finish': 'Final en action',
  'bonus.streak': 'Série de victoires',
  'opt.cards': p => `${p.n} cartes`,
  'opt.oneRound': 'Une manche',
  'opt.points': '{n} pts',
  'opt.off': 'Désactivé',
  'opt.seconds': '{n} s',

  // ---------- table ----------
  'game.roundTarget': 'Manche {n} · premier à {target}',
  'game.roundSingle': 'Manche {n} · le gagnant rafle tout',
  'pile.draw': 'Pioche',
  'pile.discard': 'Défausse',
  'pile.left': '{n} restantes',
  'strip.title': 'Ordre de jeu',
  'strip.now': 'joue',
  'strip.next': 'ensuite',
  'dir.cw': 'Sens horaire',
  'dir.ccw': 'Sens anti-horaire',
  'seat.place': p => `${ordFr(p.n)} · sorti`,
  'seat.placeShort': p => ordFr(p.n),
  'seat.score': '{n} pts',
  'seat.now': 'Joue',
  'seat.next': 'Suivant',
  'seat.catch': 'Contre-UNO !',
  'seat.joinsNext': 'joue à la prochaine manche',
  'seat.dealer': 'Distribue cette manche',
  'me.spectating': 'spectateur',
  'me.you': 'Toi',
  'me.out': p => `Fini · ${ordFr(p.place)} · ${p.pts} pts`,
  'me.meta': p => `${p.n} cartes · ${p.pts} pts`,
  'btn.uno': 'UNO !',
  'btn.unoDone': 'UNO',
  'btn.unoArmed': 'UNO prêt',
  'btn.takeUntil': 'Piocher jusqu\'au {color}',
  'btn.accept': 'Accepter +{n}',
  'btn.take': 'Prendre +{n}',
  'btn.draw': 'Piocher',
  'btn.pass': 'Passer',
  'btn.challenge': 'Contester !',
  'sort.color': 'Couleur',
  'sort.value': 'Numéro',
  'sort.none': 'Ordre de pioche',
  'sort.title': 'Tri : {mode}',

  'status.roundOverHost': 'Manche terminée : distribue la suivante quand tu veux',
  'status.gameOverHost': 'Partie terminée : on rejoue ?',
  'status.spectating': 'Spectateur · au tour de {name}',
  'status.challenge': '{card} ! Accepter ou contester ?',
  'status.stack': 'Cumule un +2/+4 ou prends {n} cartes !',
  'status.drawnPass': 'Joue la carte piochée ou passe',
  'status.drawnForced': 'Tu dois jouer la carte piochée',
  'status.yourTurn': 'À toi de jouer !',
  'status.thenNext': ' Ensuite : {name}',
  'status.youNext': ' · tu joues juste après !',
  'status.youIn': ' · tu joues dans {n} tours',
  'status.noMatch': 'À toi : rien de jouable, pioche une carte',
  'status.theirTurn': 'Au tour de {name}',
  'status.away': ' (absent, pilote auto)',
  'status.finished': p => `Tu es sorti (${ordFr(p.place)}) · au tour de ${p.name}`,


  // ---------- événements ----------
  'ev.skipped': '⊘ Passe ton tour',
  'ev.reverse': '⇄ Inversion !',
  'ev.flip': 'FLIP !',
  'ev.caught': 'Contre-UNO !',
  'ev.jumpIn': 'Interception !',
  'ev.iWin': 'J\'ai gagné !',
  'ev.out': 'Fini !',
  'ev.lastOne': 'Dernier !',
  'toast.caught': '{by} a eu {who} : pas de UNO ! +{n}',
  'toast.caughtMe': '{by} t\'a eu : tu n\'as pas dit UNO ! +{n}',
  'toast.youCaught': 'Tu as eu {who} : pas de UNO ! +{n}',
  'toast.challengeOk': 'Contestation ! {a} contre {b} : bluff démasqué (+4)',
  'toast.challengeBad': 'Contestation ! {a} contre {b} : le +4 était légal (+6)',
  'toast.swap': 'Échange de mains : {a} et {b}',
  'toast.rotate': 'Toutes les mains tournent',
  'toast.blank': 'Carte vierge de {name} : {effect}',
  'toast.blank.draw20': '{name} colle un +20 à {target} !',
  'toast.blankMe': 'Ta carte vierge : {effect}',
  'toast.blankMe.draw20': 'Tu colles un +20 à {target} !',
  'toast.blankHitMe.draw20': '{name} te colle un +20 !',
  'toast.swapMe': 'Tu échanges ta main avec {b}',
  'toast.swapHitMe': '{a} échange sa main avec toi',
  'toast.timeoutMe': 'Temps écoulé ! Le pilote auto a joué pour toi',
  'toast.timeout': '{name} a dépassé le temps',
  'toast.reshuffle': 'La défausse est remélangée dans la pioche',
  'toast.roundStart': 'Manche {n} : nouvelles places, distribution !',
  'toast.abandoned': 'Plus assez de joueurs pour continuer',
  'toast.bonus': '{label} : +{pts} pts',
  'toast.finishedMe': p => `Tu es sorti ${ordFr(p.place)} ! +${p.pts} pts`,
  'toast.finished': p => `${p.name} est sorti (${ordFr(p.place)})`,

  // ---------- historique ----------
  'log.play': p => `${p.me ? 'Tu as' : `${p.who} a`} joué <b>${p.card}</b>${p.color ? ` en ${p.color}` : ''}`,
  'log.draw': p => `${p.me ? 'Tu as' : `${p.who} a`} pioché ${p.n} carte${s(p.n)}${p.reason}`,
  'log.reason.draw2': ' (+2)',
  'log.reason.wild4': ' (+4)',
  'log.reason.draw1': ' (+1)',
  'log.reason.draw5': ' (+5)',
  'log.reason.wild2': ' (+2)',
  'log.reason.wildColor': ' (pioche couleur)',
  'log.reason.caught': ' (oubli du UNO)',
  'log.reason.challenge': ' (contestation)',
  'log.reason.blank': ' (carte vierge)',
  'log.flip': p => `<b>Flip !</b> Côté ${p.dark ? 'obscur' : 'clair'}, ${p.color}`,
  'log.pass': p => (p.me ? 'Tu as passé' : `${p.who} a passé`),
  'log.skip': p => (p.me ? 'Tu passes ton tour' : `${p.who} passe son tour`),
  'log.reverse': 'Sens inversé',
  'log.uno': p => `<b>${p.me ? 'Tu as' : `${p.who} a`} dit UNO !</b>`,
  'log.caught': p => (p.byMe ? `Tu as eu ${p.who} sans UNO` : p.whoMe ? `${p.by} t'a eu sans UNO` : `${p.by} a eu ${p.who} sans UNO`),
  'log.challenge': p => `${p.me ? 'Tu as' : `${p.who} a`} contesté le coup de ${p.target} : ${p.ok ? 'bluff démasqué' : 'il était légal'}`,
  'log.swap': p => (p.me ? `Tu échanges ta main avec ${p.target}` : p.targetMe ? `${p.who} échange sa main avec toi` : `Échange de mains : ${p.who} et ${p.target}`),
  'log.rotate': 'Toutes les mains ont tourné',
  'log.blank': p => (p.me ? `Tu vises ${p.target}` : p.targetMe ? `${p.who} te vise` : `${p.who} vise ${p.target}`),
  'log.shuffleHands': 'Toutes les mains mélangées et redistribuées',
  'log.jumpIn': p => (p.me ? 'Tu as intercepté !' : `${p.who} a intercepté !`),
  'log.timeout': p => (p.me ? 'Tu as dépassé le temps' : `${p.who} a dépassé le temps`),
  'log.reshuffle': 'Pioche remélangée',
  'log.roundStart': '<b>Manche {n}</b>, {dealer} distribue. Première carte : {card}',
  'log.roundOver': p => `<b>${p.me ? 'Tu as' : `${p.who} a`} gagné la manche</b> (+${p.pts} pts)${p.over ? '. Partie terminée !' : ''}`,
  'log.finished': p => `<b>${p.me ? 'Tu es' : `${p.who} est`} sorti</b> ${ordFr(p.place)} (+${p.pts} pts)`,
  'log.lastOne': p => `<b>${p.me ? 'Tu es' : `${p.who} est`} le dernier à avoir des cartes</b> (0 pt)${p.over ? '. Partie terminée !' : ''}`,
  'log.bonus': p => `${p.who} · ${p.label} +${p.pts}`,
  'log.abandoned': 'Partie arrêtée : plus assez de joueurs',
  'log.leave': 'Un joueur a quitté la partie',

  // ---------- coup impossible ----------
  'reason.notTurnJump': 'Ce n\'est pas ton tour (l\'interception exige exactement la même carte)',
  'reason.notTurn': 'Ce n\'est pas ton tour',
  'reason.onlyDrawn': 'Tu ne peux jouer que la carte que tu viens de piocher',
  'reason.stack': 'Cumule un +2/+4 ou prends {n} cartes',
  'reason.take': 'Prends les {n} cartes',
  'reason.takeUntil': 'Pioche jusqu\'à tomber sur une carte {color}',
  'reason.noMatch': '{card} ne va pas : il faut du {color} ou « {value} »',

  // ---------- choix ----------
  'picker.inHand': '{n} en main',
  'cards.count': p => `${p.n} carte${s(p.n)}`,
  'modal.pickColor': 'Choisis une couleur',
  'modal.pickColorFlip': 'Un joker est apparu : choisis sa couleur',
  'modal.swapWith': 'Échanger ta main avec…',
  'modal.pickBlank': 'Que fait ta carte vierge ?',
  'modal.draw20Who': 'Qui pioche 20 ?',
  'err.pickBlank': 'Choisis ce que fait la carte vierge',

  // ---------- résultats ----------
  'res.gameOverTitle': 'Partie terminée',
  'res.notEnough': 'Plus assez de joueurs pour continuer.',
  'res.youWinGame': 'Tu remportes la partie !',
  'res.winsGame': '{name} remporte la partie !',
  'res.youWonRound': 'Tu as gagné la manche {n} !',
  'res.wonRound': '{name} a gagné la manche {n} !',
  'res.final': 'Score final : {pts} points',
  'res.targetSuffix': ' (objectif {target})',
  'res.roundSub': '+{pts} points · le premier à {target} gagne',
  'res.lastSub': '{name} a gardé des cartes jusqu\'au bout : 0 point · le premier à {target} gagne',
  'res.viewTable': 'Voir la table',
  'res.lobby': 'Retour au salon',
  'res.again': 'Rejouer',
  'res.next': 'Manche suivante',
  'res.waitNew': 'En attente que {name} lance une nouvelle partie…',
  'res.waitNext': 'En attente que {name} distribue la manche suivante…',
  'res.youSuffix': ' (toi)',
  'res.out': 'fini !',
  'sb.subTarget': 'Manche {n} · premier à {target} points',
  'sb.subSingle': 'Manche {n} · une seule manche décide',
  'sb.rules': 'Règles maison : {list} · pénalité UNO {n}',
  'sb.classic': 'classiques',
  'sb.timer': ' · chrono {n} s',

  // ---------- cartes ----------
  'color.red': 'rouge',
  'color.yellow': 'jaune',
  'color.green': 'vert',
  'color.blue': 'bleu',
  'color.pink': 'rose',
  'color.teal': 'turquoise',
  'color.orange': 'orange',
  'color.purple': 'violet',
  'value.skip': 'Passe ton tour',
  'value.reverse': 'Inversion',
  'value.draw2': '+2',
  'value.wild': 'Joker',
  'value.wild4': 'Super Joker +4',
  'value.draw1': '+1',
  'value.draw5': '+5',
  'value.wild2': 'Joker +2',
  'value.wildColor': 'Joker Pioche Couleur',
  'value.skipAll': 'Passe pour tous',
  'value.flip': 'Flip',
  'value.blank': 'carte vierge',
  cardName: ({ color, value }) => {
    const wild = { wild: 'Joker', wild4: 'Super Joker +4', wild2: 'Joker +2', wildColor: 'Joker Pioche Couleur', blank: 'Carte vierge' }[value];
    if (wild) return wild;
    if (value === 'skip') return `Passe ton tour ${COLOR_FR[color]}`;
    if (value === 'skipAll') return `Passe pour tous ${COLOR_FR[color]}`;
    if (value === 'reverse') return `Inversion ${COLOR_FR_F[color]}`;
    if (value === 'flip') return `Flip ${COLOR_FR[color]}`;
    if (value === 'draw1' || value === 'draw2' || value === 'draw5') return `+${value.slice(4)} ${COLOR_FR[color]}`;
    return `${value} ${COLOR_FR[color]}`;
  },

  // ---------- UNO Flip ----------
  'side.light': 'Côté clair',
  'side.dark': 'Côté obscur',
  'flip.backsTitle': 'L\'autre face de ses cartes',
  'flip.backsOf': 'Les cartes de {name}, vues de ton côté',
  'flip.peekTitle': 'Voir l\'autre face de tes cartes (toi seul la vois)',
  'flip.peek': 'Autre face',
  'flip.peeking': 'Autre face : touche une carte pour revenir',

  // ---------- pose multiple ----------
  'multi.hint': 'Ajoute d\'autres « {v} », ou appuie sur Poser',
  'multi.play': p => `Poser ${p.n} carte${s(p.n)}`,

  // ---------- ce que le serveur dit sur le UNO ----------
  'sys.gameOn': p => (p.target ? `C'est parti ! Premier à ${p.target} points.` : 'C\'est parti ! Une seule manche décide.'),

  // ---------- erreurs du serveur ----------
  'err.roundIsOver': 'La manche est terminée',
  'err.waitRoundEnd': 'Attends la fin de la manche',
  'err.noCard': 'Tu n\'as pas cette carte',
  'err.onlyDrawn': 'Tu ne peux jouer que la carte piochée (ou passer)',
  'err.stackOrTake': p => `Cumule un +2/+4 ou prends ${p.count} cartes`,
  'err.noMatch': 'Cette carte ne correspond pas',
  'err.pickColor': 'Choisis une couleur pour le joker',
  'err.pickTarget': 'Choisis un joueur avec qui échanger ta main',
  'err.playOrPass': 'Joue la carte piochée ou passe',
  'err.drawFirst': 'Pioche d\'abord une carte',
  'err.forcedPlay': 'Jeu obligatoire activé : tu dois jouer la carte piochée',
  'err.nothingToChallenge': 'Il n\'y a rien à contester',
  'err.unoTooMany': 'Tu ne peux dire UNO que si un seul coup te laisse une carte',
  'err.oneCardOnly': 'La pose multiple est désactivée : une carte à la fois',
  'err.sameValueOnly': 'Les cartes posées ensemble doivent avoir le même chiffre ou symbole',
  'err.catchSelf': 'Tu ne peux pas te dénoncer toi-même : dis UNO !',
  'err.tooLate': 'Trop tard !',
  'err.tooEarly': 'Laisse-lui une seconde pour dire UNO !',

  // ---------- règles ----------
  'rules.html': `
    <h3>Les bases</h3>
    <p>Pose une carte de la même <b>couleur</b> ou du même <b>numéro/symbole</b> que celle du dessus, ou un <b>Joker</b>. Tu ne peux pas (ou tu ne veux pas) ? Pioche une carte : si elle est jouable, tu peux la poser tout de suite. Le premier à vider sa main gagne la manche et marque les points des cartes restant chez les autres, divisés par la racine carrée du nombre d'adversaires (numéros = leur valeur, cartes action = 20, jokers = 50) : une partie dure à peu près autant à 3 qu'à 10.</p>
    <h3>Cartes action</h3>
    <ul>
      <li><b>Passe ton tour</b> : le joueur suivant ne joue pas.</li>
      <li><b>Inversion</b> : le sens du jeu change (à 2 joueurs, ça fait comme « Passe ton tour »).</li>
      <li><b>+2</b> : le joueur suivant pioche 2 cartes et passe son tour.</li>
      <li><b>Joker</b> : tu choisis la couleur suivante.</li>
      <li><b>Super Joker +4</b> : tu choisis la couleur, le joueur suivant pioche 4 cartes et passe son tour. Il n'est <i>légal</i> que si tu n'as aucune carte de la couleur en cours. La victime peut <b>contester</b> : si tu as bluffé, c'est toi qui pioches 4 ; si tu étais honnête, elle pioche 6.</li>
    </ul>
    <h3>Points bonus (activés par défaut)</h3>
    <ul>
      <li>Contre-UNO réussi : <b>+10</b></li>
      <li>Poser 3 cartes ou plus d'un coup : <b>+5 par carte</b></li>
      <li>Finir sur une carte action ou un joker : <b>+20</b></li>
      <li>Gagner des manches d'affilée : <b>+10</b>, <b>+20</b>, puis <b>+30</b> à chaque victoire suivante</li>
    </ul>
    <h3>UNO !</h3>
    <p>Appuie sur <b>UNO !</b> quand il te reste 2 cartes (avant de jouer) ou juste après être passé à 1 (avec la règle <b>UNO à la dernière carte</b> : seulement une fois à 1 carte). Si tu oublies, n'importe qui peut appuyer sur <b>Contre-UNO !</b> avant que le joueur suivant ne joue, et tu pioches une pénalité.</p>
    <h3>UNO Flip (l'hôte l'active dans le salon)</h3>
    <p>Chaque carte a un <b>côté clair</b> et un <b>côté obscur</b>. On commence côté clair. Tu vois la face en jeu de tes cartes, et les autres voient leur autre face : surveille ce que tiennent tes adversaires ! Touche un joueur pour voir ses cartes en grand.</p>
    <ul>
      <li><b>Flip</b> : toutes les cartes se retournent, mains, pioche et défausse. Si un joker apparaît sur le dessus, tu choisis sa couleur.</li>
      <li>Côté clair : <b>+1</b> (le joueur suivant pioche 1 carte et passe son tour) et <b>Joker +2</b> (tu choisis la couleur, le suivant pioche 2 et passe son tour ; contestable comme un +4).</li>
      <li>Côté obscur : <b>+5</b> (le suivant pioche 5 et passe son tour), <b>Passe pour tous</b> (tu rejoues) et <b>Joker Pioche Couleur</b> (tu choisis une couleur, le suivant pioche jusqu'à tomber dessus et passe son tour). On ne peut pas le contester, sauf si l'hôte active <b>Contester la Pioche Couleur</b>.</li>
      <li>Points : +1 = 10, +5 / Inversion / Passe / Flip = 20, Passe pour tous = 30, Joker = 40, Joker +2 = 50, Joker Pioche Couleur = 60.</li>
    </ul>
    <h3>Règles maison (l'hôte choisit dans le salon)</h3>
    <ul>
      <li><b>Pose multiple</b> : pose d'un coup plusieurs cartes du même chiffre ou symbole, quelle que soit leur couleur (par ex. quatre « 1 »). Seule la première doit correspondre ; la dernière choisit la couleur. Les cartes action s'additionnent : deux +2 font +4, deux « Passe ton tour » sautent deux joueurs.</li>
      <li><b>Dernier survivant</b> : vider ta main ne finit pas la manche, tu sors simplement du jeu. La manche s'arrête quand un seul joueur a encore des cartes : il marque 0 point. Les points dépendent de ta place : 100 pour le premier sorti, jusqu'à 0 pour le dernier (à 5 joueurs : 100, 75, 50, 25, 0).</li>
      <li><b>Cumul</b> : réponds à un +2 par un +2 ou un +4, ou à un +4 par un +4. La pénalité grossit jusqu'à ce que quelqu'un ne puisse plus cumuler.</li>
      <li><b>Piocher jusqu'à pouvoir jouer</b> : continue de piocher jusqu'à avoir une carte jouable.</li>
      <li><b>Jeu obligatoire</b> : si la carte piochée est jouable, tu dois la jouer.</li>
      <li><b>Cartes vierges</b> : des jokers avec une règle choisie par l'hôte (+20 sur le joueur de ton choix, tous les autres piochent 4, échanger sa main avec le joueur de son choix, toutes les mains passent au voisin dans le sens du jeu, toutes les mains mélangées, rejouer), ou par le joueur au moment de la jouer.</li>
      <li><b>Interception</b> : tu as exactement la même carte (couleur et numéro) que celle du dessus ? Pose-la quand tu veux, même hors de ton tour. Le jeu reprend après toi.</li>
      <li><b>Chrono par tour</b> : quand le temps est écoulé, le pilote auto joue pour toi.</li>
    </ul>
    <h3>Astuces</h3>
    <ul>
      <li>Si quelqu'un se déconnecte, le pilote auto joue pour lui après 10 s. Rouvre la page pour revenir.</li>
      <li>Ajoute des bots pour compléter la table ou t'entraîner seul.</li>
      <li>Appuie sur <b>Tri</b> pour trier ta main par couleur, par numéro, ou dans l'ordre où tu as pioché.</li>
      <li>Chaque joueur choisit sa langue avec le bouton en haut de l'écran d'accueil.</li>
    </ul>`,
};

const DICTS = { en, fr };
addStrings(DICTS);

export { DICTS };
export { t, has, getLang, setLang, onLangChange, applyStatic } from '../../../shared/i18n.js';
