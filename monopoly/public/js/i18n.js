// Monopoly's own words, in English and in French.
// Values are strings with {placeholders} or functions of params (for plurals & grammar).
// HTML is only produced by a few keys (rules, intro steps, card lines); callers escape names first.
// Everything the three games share (the home and lobby screens, the chat, the menu, what the
// server can say) lives in shared/i18n.js.
// Street names follow each country's board: Atlantic City in English, Paris in French.

import { addStrings, t, has, getLang } from '../../../shared/i18n.js';

const s = n => (n === 1 ? '' : 's');

const SQ_EN = [
  'GO', 'Mediterranean Avenue', 'Community Chest', 'Baltic Avenue', 'Income Tax', 'Reading Railroad', 'Oriental Avenue', 'Chance', 'Vermont Avenue', 'Connecticut Avenue',
  'Jail', 'St. Charles Place', 'Electric Company', 'States Avenue', 'Virginia Avenue', 'Pennsylvania Railroad', 'St. James Place', 'Community Chest', 'Tennessee Avenue', 'New York Avenue',
  'Free Parking', 'Kentucky Avenue', 'Chance', 'Indiana Avenue', 'Illinois Avenue', 'B&O Railroad', 'Atlantic Avenue', 'Ventnor Avenue', 'Water Works', 'Marvin Gardens',
  'Go to Jail', 'Pacific Avenue', 'North Carolina Avenue', 'Community Chest', 'Pennsylvania Avenue', 'Short Line', 'Chance', 'Park Place', 'Luxury Tax', 'Boardwalk',
];
const SQ_FR = [
  'Départ', 'Boulevard de Belleville', 'Caisse de communauté', 'Rue Lecourbe', 'Impôts sur le revenu', 'Gare Montparnasse', 'Rue de Vaugirard', 'Chance', 'Rue de Courcelles', 'Avenue de la République',
  'Prison', 'Boulevard de la Villette', 'Compagnie d\'électricité', 'Avenue de Neuilly', 'Rue de Paradis', 'Gare de Lyon', 'Avenue Mozart', 'Caisse de communauté', 'Boulevard Saint-Michel', 'Place Pigalle',
  'Parc gratuit', 'Avenue Matignon', 'Chance', 'Boulevard Malesherbes', 'Avenue Henri-Martin', 'Gare du Nord', 'Faubourg Saint-Honoré', 'Place de la Bourse', 'Compagnie des eaux', 'Rue La Fayette',
  'Allez en prison', 'Avenue de Breteuil', 'Avenue Foch', 'Caisse de communauté', 'Boulevard des Capucines', 'Gare Saint-Lazare', 'Chance', 'Avenue des Champs-Élysées', 'Taxe de luxe', 'Rue de la Paix',
];

// What fits on a square of the board: a square is read at a glance (its colour, its place),
// and the full name is on its card. A middle dot marks where a name may break when the square
// is narrow; it prints as a hyphen at the end of the line.
const SHORT_EN = {
  1: 'Medi·terra·nean', 2: 'Com·munity Chest', 3: 'Baltic', 5: 'Read·ing', 6: 'Ori·ental', 8: 'Ver·mont', 9: 'Con·necti·cut', 11: 'St. Char·les', 12: 'Elec·tric Co.', 13: 'States', 14: 'Vir·ginia',
  15: 'Penn·syl·vania', 16: 'St. James', 17: 'Com·munity Chest', 18: 'Ten·nes·see', 19: 'New York', 21: 'Ken·tucky', 23: 'In·diana', 24: 'Illi·nois', 25: 'B&O', 26: 'Atlan·tic', 27: 'Vent·nor', 28: 'Water Works',
  29: 'Marvin Gar·dens', 31: 'Pa·cific', 32: 'N. Caro·lina', 33: 'Com·munity Chest', 34: 'Penn·syl·vania', 35: 'Short Line', 37: 'Park Place', 39: 'Board·walk',
};
const SHORT_FR = {
  1: 'Belle·ville', 2: 'Caisse', 3: 'Lec·ourbe', 4: 'Impôts', 5: 'Mont·par·nasse', 6: 'Vau·girard', 8: 'Cour·celles', 9: 'Répu·blique', 11: 'Vil·lette', 12: 'Élec·tri·cité', 13: 'Neu·illy', 14: 'Para·dis',
  15: 'Lyon', 16: 'Mozart', 17: 'Caisse', 18: 'Saint-Michel', 19: 'Pi·galle', 21: 'Ma·tignon', 23: 'Males·herbes', 24: 'Henri-Martin', 25: 'Nord', 26: 'St-Honoré', 27: 'La Bourse', 28: 'Eaux',
  29: 'La Fay·ette', 31: 'Bre·teuil', 32: 'Foch', 33: 'Caisse', 34: 'Ca·pu·cines', 35: 'St-Lazare', 37: 'Ély·sées', 39: 'Rue de la Paix',
};

const CHANCE_EN = [
  'Advance to Boardwalk.',
  'Advance to GO. Collect $200.',
  'Advance to Illinois Avenue. If you pass GO, collect $200.',
  'Advance to St. Charles Place. If you pass GO, collect $200.',
  'Advance to the nearest Railroad. If it\'s owned, pay the owner twice the rent.',
  'Advance to the nearest Railroad. If it\'s owned, pay the owner twice the rent.',
  'Advance to the nearest Utility. If it\'s owned, roll the dice and pay the owner ten times the throw.',
  'Bank pays you a dividend of $50.',
  'Get Out of Jail Free. Keep this card until you need it or trade it.',
  'Go back 3 spaces.',
  'Go to Jail. Go directly to Jail, do not pass GO, do not collect $200.',
  'Make general repairs on all your property: $25 per house, $100 per hotel.',
  'Speeding fine: pay $15.',
  'Take a trip to Reading Railroad. If you pass GO, collect $200.',
  'You have been elected Chairman of the Board. Pay each player $50.',
  'Your building loan matures. Collect $150.',
];
const CHEST_EN = [
  'Advance to GO. Collect $200.',
  'Bank error in your favor. Collect $200.',
  'Doctor\'s fee. Pay $50.',
  'From sale of stock you get $50.',
  'Get Out of Jail Free. Keep this card until you need it or trade it.',
  'Go to Jail. Go directly to Jail, do not pass GO, do not collect $200.',
  'Holiday fund matures. Receive $100.',
  'Income tax refund. Collect $20.',
  'It\'s your birthday. Collect $10 from every player.',
  'Life insurance matures. Collect $100.',
  'Pay hospital fees of $100.',
  'Pay school fees of $50.',
  'Receive a $25 consultancy fee.',
  'You are assessed for street repairs: $40 per house, $115 per hotel.',
  'You have won second prize in a beauty contest. Collect $10.',
  'You inherit $100.',
];
const CHANCE_FR = [
  'Rendez-vous Rue de la Paix.',
  'Avancez jusqu\'à la case Départ. Recevez 200 €.',
  'Rendez-vous Avenue Henri-Martin. Si vous passez par la case Départ, recevez 200 €.',
  'Rendez-vous Boulevard de la Villette. Si vous passez par la case Départ, recevez 200 €.',
  'Avancez jusqu\'à la gare la plus proche. Si elle a un propriétaire, payez-lui le double du loyer.',
  'Avancez jusqu\'à la gare la plus proche. Si elle a un propriétaire, payez-lui le double du loyer.',
  'Avancez jusqu\'à la compagnie la plus proche. Si elle a un propriétaire, lancez les dés et payez-lui dix fois le résultat.',
  'La banque vous verse un dividende de 50 €.',
  'Vous êtes libéré de prison. Gardez cette carte jusqu\'à ce qu\'elle serve, ou échangez-la.',
  'Reculez de trois cases.',
  'Allez en prison. Allez directement en prison, ne passez pas par la case Départ, ne recevez pas 200 €.',
  'Faites des réparations dans toutes vos propriétés : 25 € par maison, 100 € par hôtel.',
  'Amende pour excès de vitesse : 15 €.',
  'Allez à la Gare Montparnasse. Si vous passez par la case Départ, recevez 200 €.',
  'Vous êtes élu président du conseil d\'administration. Versez 50 € à chaque joueur.',
  'Votre prêt immobilier vous rapporte 150 €.',
];
const CHEST_FR = [
  'Avancez jusqu\'à la case Départ. Recevez 200 €.',
  'Erreur de la banque en votre faveur. Recevez 200 €.',
  'Payez la note du médecin : 50 €.',
  'La vente de votre stock vous rapporte 50 €.',
  'Vous êtes libéré de prison. Gardez cette carte jusqu\'à ce qu\'elle serve, ou échangez-la.',
  'Allez en prison. Allez directement en prison, ne passez pas par la case Départ, ne recevez pas 200 €.',
  'Votre épargne de vacances vous rapporte 100 €.',
  'Les impôts vous remboursent 20 €.',
  'C\'est votre anniversaire : chaque joueur vous donne 10 €.',
  'Votre assurance-vie vous rapporte 100 €.',
  'Payez l\'hôpital : 100 €.',
  'Payez les frais de scolarité : 50 €.',
  'Recevez 25 € d\'honoraires.',
  'Vous êtes imposé pour des réparations de voirie : 40 € par maison, 115 € par hôtel.',
  'Vous avez gagné le deuxième prix de beauté. Recevez 10 €.',
  'Vous héritez de 100 €.',
];

const listKeys = (prefix, list) => Object.fromEntries(list.map((v, i) => [`${prefix}.${i}`, v]));
const shortKeys = list => Object.fromEntries(Object.entries(list).map(([i, v]) => [`sq.${i}.short`, v.replaceAll('·', '\u00AD')]));

const en = {
  // ---------- page ----------
  'home.tagline': 'Buy streets, build hotels, bankrupt your friends.',
  'title.page': 'Monopoly Night',
  'title.yourTurn': 'Your turn! · Monopoly',
  'title.trade': 'Propose a trade',
  theBank: 'the bank',
  thePot: 'the Free Parking pot',
  worth: 'worth {amount}',
  youShort: 'YOU',              // the tag over my token

  // ---------- lobby ----------
  'lobby.tip': 'Everyone starts on GO with {amount}. Bots fill in for anyone who drops.',
  'lobby.start': p => `Start the game · ${p.n} players`,
  'tag.jail': 'In jail',
  'tag.jailCard': 'Get Out of Jail Free card',
  'tag.bankrupt': 'bankrupt',

  // ---------- rules the host picks ----------
  'set.timeLimit': 'Time limit',
  'set.timeLimit.hint': 'When time runs out, the richest player wins',
  'set.startCash': 'Starting cash',
  'set.startCash.hint': 'What every player begins the game with',
  'set.dealProps': 'Quick start',
  'set.dealProps.hint': 'Deal random properties to everyone at the start',
  'set.turnTimer': 'Turn timer',
  'set.turnTimer.hint': 'Autopilot plays for whoever takes too long',
  'set.auctions': 'Auctions',
  'set.auctions.hint': 'A property nobody buys goes to the highest bidder',
  'set.freeParking': 'Free Parking jackpot',
  'set.freeParking.hint': 'Taxes and fines pile up; landing on Free Parking takes them',
  'set.doubleGo': 'Double on GO',
  'set.doubleGo.hint': 'Landing right on GO pays $400',
  'opt.noLimit': 'No limit',
  'opt.minutes': '{n} min',
  'opt.off': 'Off',
  'opt.props': '{n} each',
  'opt.seconds': '{n} s',

  // ---------- the board ----------
  'board.label': 'Monopoly board. Tap a square to read its card.',
  'board.collect': 'Collect {amount} salary as you pass',
  'board.inJail': 'IN JAIL',
  'board.visiting': 'JUST VISITING',
  'tile.free': 'For sale for {amount}',
  'tile.owned': 'Owned by {name}',
  'tile.mortgaged': 'Mortgaged',
  'tile.houses': p => `With ${p.n} house${s(p.n)}`,
  'tile.hotel': 'With a hotel',
  'tile.card': 'Opens its card',
  'deck.chance': 'Chance',
  'deck.chest': 'Community Chest',

  // ---------- the middle of the board ----------
  'turn.yours': 'Your turn',
  'turn.theirs': '{name}\'s turn',
  'turn.over': 'Game over',
  'status.yourRoll': 'Roll the dice!',
  'status.jailChoice': p => `You're in jail (try ${p.n} of 3): roll doubles, pay, or use a card`,
  'status.youLanded': 'You are on {square}. Buy it?',
  'status.youDone': 'Build, trade or mortgage, then end your turn',
  'status.deciding': '{name} is thinking about {square}',
  'status.rolling': '{name} is rolling…',
  'status.finishing': '{name} is finishing their turn…',
  'status.auction': 'Auction for {square}',
  'status.youOwe': 'You owe {amount} to {to}',
  'status.owes': '{name} owes {amount} to {to}…',
  'status.winner': '{name} wins!',
  'clock.left': '{time} left',
  'clock.lastTurn': 'Last turn!',
  'clock.noLimit': 'No time limit',
  'dice.aria': 'The dice',
  'dice.ariaValue': 'The dice show {a} and {b}',

  'btn.roll': 'Roll the dice',
  'btn.rollDoubles': 'Roll for doubles',
  'btn.payJail': 'Pay {amount}',
  'btn.useCard': 'Use card',
  'btn.buy': 'Buy · {amount}',
  'btn.auction': 'Auction it',
  'btn.skip': 'Don\'t buy',
  'btn.deed': 'See the card',
  'btn.endTurn': 'End turn',
  'btn.pay': 'Pay {amount}',
  'btn.bankrupt': 'Declare bankruptcy',
  'btn.openAuction': 'Bid in the auction',
  'btn.results': 'Results',
  'btn.trade': 'Trade',
  'btn.cancelOffer': 'Withdraw my offer',
  'btn.seeOffer': '{name} offers a trade',
  'hint.raise': 'Not enough cash: auction it, or mortgage a property first.',
  'hint.debt': 'Tap your properties to sell houses or mortgage, then pay.',
  'hint.debtHopeless': 'Even selling everything won\'t cover it.',
  'hint.payFirst': 'Pay what you owe first',
  'bubble.doubles': 'Doubles!',
  'bubble.jail': 'Jail!',
  'bubble.speeding': '3 doubles: speeding!',
  'bubble.free': 'Free!',

  // ---------- under the board: the players, my properties ----------
  'side.players': 'Players',
  'side.myProps': 'Your properties',
  'side.noProps': 'Nothing yet. Land on a free property to buy it.',
  'side.watching': 'You\'re watching this game. You\'ll play the next one.',
  'side.noPropsThem': 'No properties.',
  'side.canBuild': 'full set: build!',
  'side.allOf': 'full set',
  'side.owned': '{n} of {total}',
  'side.trading': '{a} and {b} are trading',
  'side.houses': '{n} houses left in the bank',
  'side.hotels': '{n} hotels left in the bank',
  'side.pot': '{amount} in the pot',
  'where.on': 'on {square}',
  'where.jail': 'in jail',

  // ---------- the card of a square ----------
  'deed.title': 'TITLE DEED',
  'deed.titlePlain': 'DEED',
  'deed.rent': 'Rent',
  'deed.withSet': 'Rent with the full color set',
  'deed.withHouses': p => `With ${p.n} house${s(p.n)}`,
  'deed.withHotel': 'With a hotel',
  'deed.houseCost': 'Houses cost',
  'deed.rails': p => `Rent with ${p.n} railroad${s(p.n)} owned`,
  'deed.util1': 'One utility owned: rent is 4× the dice.',
  'deed.util2': 'Both owned: rent is 10× the dice.',
  'deed.mortgage': 'Mortgage value',
  'deed.ownedBy': 'Owned by {name}',
  'deed.forSale': 'For sale · {amount}',
  'deed.mortgaged': 'mortgaged',
  'deed.mortgagedShort': 'M',
  'deed.build': 'Build a house · {amount}',
  'deed.buildHotel': 'Build a hotel · {amount}',
  'deed.sell': 'Sell a building · +{amount}',
  'deed.doMortgage': 'Mortgage · +{amount}',
  'deed.unmortgage': 'Pay off the mortgage · {amount}',

  // ---------- auction ----------
  'auction.title': 'Auction',
  'auction.lead': 'Highest bid when the clock runs out wins it.',
  'auction.high': 'Top bid: {amount} by {name}',
  'auction.noBids': 'No bids yet',
  'auction.yourCash': 'You have {amount}',
  'auction.custom': 'Your bid',
  'auction.bid': 'Bid',
  'bid.add': 'Bid {amount}',
  'auction.pass': 'Drop out',
  'auction.hide': 'Hide for now',
  'auction.youreOut': 'You dropped out of this auction.',
  'auction.watching': 'You\'re watching this auction.',
  'auction.outList': 'Dropped out:',
  'auction.aria': '{n} seconds left',

  // ---------- trades ----------
  'trade.title': 'Trade',
  'trade.pick': 'Trading with',
  'trade.with': 'Trade with {name}',
  'trade.youGive': 'You give',
  'trade.theyGive': '{name} gives',
  'trade.cash': 'Cash',
  'trade.cards': 'Jail cards',
  'trade.cardsN': p => `${p.n} Get Out of Jail Free card${s(p.n)}`,
  'trade.noProps': 'No properties to trade.',
  'trade.nothing': 'Nothing',
  'trade.send': 'Send the offer',
  'offer.title': '{name} offers you a trade',
  'offer.youGet': 'You get',
  'offer.youGive': 'You give',
  'offer.accept': 'Accept',
  'offer.decline': 'Decline',

  // ---------- the end ----------
  'results.youWin': 'You win!',
  'results.wins': '{name} wins!',
  'results.byTime': 'Time\'s up: ranked by total worth (cash, property, buildings).',
  'results.byBankrupt': 'Last one standing. Everyone else went bankrupt.',
  'results.again': 'Play again',
  'results.lobby': 'Back to lobby',
  'results.waitHost': 'Waiting for {name}…',
  'results.worth': 'Total worth',
  'fx.youWin': 'YOU WIN!',
  'fx.winner': '{name} WINS!',

  'confirm.bankrupt': 'Give up everything? Tap again',

  'toast.debt': 'You owe {amount}: sell or mortgage to pay it',
  'toast.bankrupt': '{name} went bankrupt!',
  'toast.tradeDone': 'Trade done between {a} and {b}',
  'toast.tradeDeclined': '{name} declined your offer',
  'toast.offerSent': 'Offer sent to {name}',
  'toast.timeout': 'Time\'s up: autopilot played for you',
  'toast.paidRent': 'You paid {amount} rent to {name} for {square}',
  'toast.owedRent': 'You owe {amount} rent to {name} for {square}',
  'toast.gotRent': '{name} paid you {amount} rent for {square}',

  // ---------- what the choice in front of you means ----------
  'explain.watching': 'You\'re watching. Tap any square to read its card.',
  'explain.wait': 'Waiting for {name}. Meanwhile you can tap squares to read them, or propose a trade.',
  'explain.auction': 'Nobody bought it, so everyone bids. Highest bid when the clock runs out wins it.',
  'explain.roll': 'Roll the two dice: your token moves that many squares, clockwise.',
  'explain.doubles': 'You rolled doubles, so you play again! Roll once more.',
  'explain.jail': 'Roll doubles to get out for free, or pay $50 (or use a card) and roll normally. After 3 failed tries you pay anyway.',
  // short: on a phone only three lines of this fit under the dice (the card has the numbers)
  'explain.buy.street': '{square} is unowned. Buy it: whoever lands here pays you rent.',
  'explain.buy.rail': '{square} is unowned. Buy it: whoever lands here pays you, more for each railroad you own.',
  'explain.buy.util': '{square} is unowned. Buy it: whoever lands here pays 4× their dice roll.',
  'explain.orAuction': 'Or auction it: everyone bids.',
  'explain.orSkip': 'Or pass.',
  'explain.done': 'Your move is done. Tap End turn. (You can also tap your properties to mortgage, or trade first.)',
  'explain.doneBuild': 'You own a full color set! Tap one of its streets (below or on the board) to build houses, then End turn.',

  // ---------- first game ----------
  'intro.title': 'Monopoly in 30 seconds',
  'intro.you': 'This is you on the board: your token carries the YOU tag and your colour.',
  'intro.go': 'Let\'s play!',
  'intro.more': 'Full rules',
  'intro.steps': `
    <li><b>Roll</b> on your turn. Your token moves around the board, clockwise. Passing <b>GO</b> pays you $200.</li>
    <li><b>Free property?</b> Buy it. From then on, every player who lands on it pays <b>you</b> rent.</li>
    <li><b>Someone else's property?</b> You pay them rent. That's how people go broke.</li>
    <li><b>Own a whole colour</b> (all the streets of one colour)? Tap one to build houses: the rent goes way up.</li>
    <li><b>Win</b> by being the last one with money, or the richest when the clock at the top runs out.</li>
    <li>The middle of the board always says what just happened and what you can do. Tap any square to read its card.</li>`,

  // ---------- game log ----------
  'ev.start': 'The game begins. {name} goes first.',
  'ev.dealt': '{name} was dealt {square}',
  'ev.turn': p => (p.me ? '— Your turn —' : `— ${p.name}'s turn —`),
  'ev.roll': p => `${p.name} rolled ${p.dice} = ${p.total}`,
  'ev.move': '{name} moved to {to}',
  'ev.collect': p => `${p.name} collected ${p.amount}${p.reason === 'go' ? ' for passing GO' : p.reason === 'parking' ? ' from Free Parking' : ''}`,
  'ev.buy': '{name} bought {square} for {amount}',
  'ev.decline': '{name} passed on {square}',
  'ev.rent': '{name} pays {amount} rent to {owner} for {square}',
  'ev.tax': '{name} pays {amount} for {square}',
  'ev.card': '{deck}: <i>{card}</i>',
  'ev.jail': '{name} went to jail',
  'ev.jailFree': p => `${p.name} got out of jail${p.how === 'doubles' ? ' with doubles' : p.how === 'card' ? ' with a card' : ' by paying'}`,
  'ev.jailStay': p => `${p.name} stays in jail (try ${p.tries} of 3)`,
  'ev.speeding': 'Three doubles in a row: {name} is caught speeding!',
  'ev.auction': '{square} goes up for auction',
  'ev.bid': '{name} bids {amount}',
  'ev.auctionPass': '{name} drops out of the auction',
  'ev.auctionWon': '{name} wins {square} for {amount}',
  'ev.auctionNone': 'Nobody bid: {square} stays with the bank',
  'ev.build': p => `${p.name} built ${p.houses === 5 ? 'a hotel' : 'a house'} on ${p.square}`,
  'ev.sell': '{name} sold a building on {square} for {amount}',
  'ev.mortgage': '{name} mortgaged {square} for {amount}',
  'ev.unmortgage': '{name} paid off the mortgage on {square}',
  'ev.debt': '{name} owes {amount} and must raise the money',
  'ev.paid': '{name} paid {amount} to {to}',
  'ev.bankrupt': p => `${p.name} is bankrupt${p.heir ? `: everything goes to ${p.to}` : ''}`,
  'ev.tradeOffer': '{name} offers {target} a trade',
  'ev.tradeDone': '{name} and {target} made a trade',
  'ev.tradeDeclined': '{name} declined the trade',
  'ev.tradeCancelled': '{name} withdrew the offer',
  'ev.tradeFailed': 'The trade between {name} and {target} fell through',
  'ev.timeout': '{name} ran out of time',
  'ev.gameOver': 'Game over! {winner} wins.',

  // ---------- server system messages ----------
  'sys.monoOn': p => (p.minutes ? `Game on! ${p.minutes} minutes, then the richest player wins.` : 'Game on! Last one standing wins.'),

  // the server's answers, in our own words (some are also checked here before asking)
  'err.gameIsOver': 'The game is over',
  'err.waitGameEnd': 'Wait for this game to end',
  'err.rollFirst': 'Roll the dice first',
  'err.alreadyRolled': 'You already rolled',
  'err.notInJail': 'You are not in jail',
  'err.noJailCard': 'You have no Get Out of Jail Free card',
  'err.nothingToBuy': 'There is nothing to buy here',
  'err.decideFirst': 'Buy it or put it up for auction first',
  'err.cantAfford': 'Not enough cash',
  'err.auctionRunning': 'Wait for the auction to finish',
  'err.noAuction': 'There is no auction',
  'err.bidTooLow': p => `Bid more than ${p.min}`,
  'err.youPassed': 'You dropped out of this auction',
  'err.notYours': 'That property is not yours',
  'err.notAStreet': 'You can only build on streets',
  'err.needGroup': 'You need the whole color group to build',
  'err.groupMortgaged': 'Pay off the mortgages in this group first',
  'err.buildEvenly': 'Build evenly: put houses on the other streets of this group first',
  'err.sellEvenly': 'Sell evenly: sell from the other streets of this group first',
  'err.maxBuilt': 'This street already has a hotel',
  'err.noBuildings': 'There is nothing to sell here',
  'err.noHousesLeft': 'The bank is out of houses',
  'err.noHotelsLeft': 'The bank is out of hotels',
  'err.sellBuildingsFirst': 'Sell the buildings in this color group first',
  'err.alreadyMortgaged': 'Already mortgaged',
  'err.notMortgaged': 'Not mortgaged',
  'err.inDebt': p => `Raise ${p.amount} first: sell buildings or mortgage, then pay`,
  'err.noDebt': 'You don\'t owe anything',
  'err.cantPayYet': 'You still can\'t cover it: sell, mortgage or declare bankruptcy',
  'err.tradeBusy': 'Another trade is waiting for an answer',
  'err.noTrade': 'There is no trade to answer',
  'err.badTrade': 'That trade doesn\'t work anymore',
  'err.emptyTrade': 'Put something in the trade',
  'err.tradeSelf': 'Pick another player to trade with',

  'rules.title': 'How to play Monopoly',
  'rules.html': `
    <h3>Goal</h3>
    <p>Be the last player who isn't bankrupt, or the richest one when the time limit runs out (cash + property + buildings).</p>
    <h3>Your turn</h3>
    <ul>
      <li><b>Roll</b> and move. Passing <b>GO</b> pays $200.</li>
      <li>Land on a free property: <b>buy</b> it, or let it go to <b>auction</b> where everyone bids (you too).</li>
      <li>Land on someone's property: pay <b>rent</b>. Owning a whole color set doubles the rent on empty lots.</li>
      <li><b>Doubles</b> roll again. Three doubles in a row send you to jail.</li>
      <li>Chance and Community Chest cards do what they say.</li>
    </ul>
    <h3>Jail</h3>
    <p>Pay $50, use a Get Out of Jail Free card, or try to roll doubles. After 3 misses you pay $50 and move.</p>
    <h3>Building</h3>
    <ul>
      <li>Own a whole color set to build houses. Build <b>evenly</b>: one house on each before a second on any.</li>
      <li>Four houses become a <b>hotel</b>. The bank only has 32 houses and 12 hotels.</li>
      <li>Tap any square on the board, or one of your properties, to see its card and build, sell or mortgage.</li>
    </ul>
    <h3>Money trouble</h3>
    <p>Can't pay? Sell buildings (half price) or <b>mortgage</b> properties (half their price, no rent while mortgaged, +10% to pay it back). If you still can't pay, you're bankrupt: what you own goes to whoever you owed.</p>
    <h3>Trades</h3>
    <p>Tap <b>Trade</b> above the players, or tap a player, to offer property, cash and jail cards. They accept or decline.</p>
    <h3>Bots and keyboard</h3>
    <ul>
      <li>Bots fill seats and buy, bid, build and trade on their own. If someone disconnects, the autopilot plays for them after 10 s. Reopen the page to take your seat back.</li>
      <li>Keyboard: <code>R</code>/<code>Space</code> roll · <code>B</code> buy · <code>A</code> auction · <code>E</code> end turn · <code>T</code> chat.</li>
    </ul>`,

  ...listKeys('sq', SQ_EN),
  ...shortKeys(SHORT_EN),
  ...listKeys('chance', CHANCE_EN),
  ...listKeys('chest', CHEST_EN),
};

const fr = {
  // ---------- page ----------
  'home.tagline': 'Achète des rues, construis des hôtels, ruine tes amis.',
  'title.page': 'Monopoly Night',
  'title.yourTurn': 'À toi ! · Monopoly',
  'title.trade': 'Proposer un échange',
  theBank: 'la banque',
  thePot: 'la cagnotte du Parc gratuit',
  worth: 'vaut {amount}',
  youShort: 'TOI',

  // ---------- lobby ----------
  'lobby.tip': 'Tout le monde part de la case Départ avec {amount}. Les bots remplacent ceux qui se déconnectent.',
  'lobby.start': p => `Lancer la partie · ${p.n} joueurs`,
  'tag.jail': 'En prison',
  'tag.jailCard': 'Carte « Libéré de prison »',
  'tag.bankrupt': 'en faillite',

  // ---------- rules the host picks ----------
  'set.timeLimit': 'Durée',
  'set.timeLimit.hint': 'À la fin du temps, le plus riche gagne',
  'set.startCash': 'Argent de départ',
  'set.startCash.hint': 'Ce que chaque joueur reçoit au début',
  'set.dealProps': 'Départ rapide',
  'set.dealProps.hint': 'Distribue des propriétés au hasard à chacun au départ',
  'set.turnTimer': 'Chrono par tour',
  'set.turnTimer.hint': 'Le pilote auto joue pour celui qui traîne',
  'set.auctions': 'Enchères',
  'set.auctions.hint': 'Une propriété que personne n\'achète va au plus offrant',
  'set.freeParking': 'Cagnotte du Parc gratuit',
  'set.freeParking.hint': 'Taxes et amendes s\'accumulent ; le Parc gratuit les rafle',
  'set.doubleGo': 'Double sur Départ',
  'set.doubleGo.hint': 'S\'arrêter pile sur Départ rapporte 400 €',
  'opt.noLimit': 'Sans limite',
  'opt.minutes': '{n} min',
  'opt.off': 'Non',
  'opt.props': '{n} chacun',
  'opt.seconds': '{n} s',

  // ---------- the board ----------
  'board.label': 'Plateau de Monopoly. Touche une case pour lire sa carte.',
  'board.collect': 'Recevez {amount} en passant',
  'board.inJail': 'PRISON',
  'board.visiting': 'SIMPLE VISITE',
  'tile.free': 'À vendre pour {amount}',
  'tile.owned': 'À {name}',
  'tile.mortgaged': 'Hypothéquée',
  'tile.houses': p => `Avec ${p.n} maison${s(p.n)}`,
  'tile.hotel': 'Avec un hôtel',
  'tile.card': 'Ouvre sa carte',
  'deck.chance': 'Chance',
  'deck.chest': 'Caisse de communauté',

  // ---------- the middle of the board ----------
  'turn.yours': 'À toi',
  'turn.theirs': 'Tour de {name}',
  'turn.over': 'Partie terminée',
  'status.yourRoll': 'Lance les dés !',
  'status.jailChoice': p => `Tu es en prison (essai ${p.n} sur 3) : fais un double, paie ou utilise une carte`,
  'status.youLanded': 'Tu es sur {square}. Tu l\'achètes ?',
  'status.youDone': 'Construis, échange ou hypothèque, puis finis ton tour',
  'status.deciding': '{name} réfléchit à {square}',
  'status.rolling': '{name} lance les dés…',
  'status.finishing': '{name} finit son tour…',
  'status.auction': 'Enchères pour {square}',
  'status.youOwe': 'Tu dois {amount} à {to}',
  'status.owes': '{name} doit {amount} à {to}…',
  'status.winner': '{name} gagne !',
  'clock.left': 'encore {time}',
  'clock.lastTurn': 'Dernier tour !',
  'clock.noLimit': 'Sans limite de temps',
  'dice.aria': 'Les dés',
  'dice.ariaValue': 'Les dés marquent {a} et {b}',

  'btn.roll': 'Lancer les dés',
  'btn.rollDoubles': 'Tenter un double',
  'btn.payJail': 'Payer {amount}',
  'btn.useCard': 'Utiliser la carte',
  'btn.buy': 'Acheter · {amount}',
  'btn.auction': 'Aux enchères',
  'btn.skip': 'Ne pas acheter',
  'btn.deed': 'Voir la carte',
  'btn.endTurn': 'Finir le tour',
  'btn.pay': 'Payer {amount}',
  'btn.bankrupt': 'Déclarer faillite',
  'btn.openAuction': 'Enchérir',
  'btn.results': 'Résultats',
  'btn.trade': 'Échanger',
  'btn.cancelOffer': 'Retirer mon offre',
  'btn.seeOffer': '{name} propose un échange',
  'hint.raise': 'Pas assez d\'argent : mets aux enchères, ou hypothèque une propriété.',
  'hint.debt': 'Touche tes propriétés pour vendre des maisons ou hypothéquer, puis paie.',
  'hint.debtHopeless': 'Même en vendant tout, ça ne suffira pas.',
  'hint.payFirst': 'Paie d\'abord ce que tu dois',
  'bubble.doubles': 'Double !',
  'bubble.jail': 'Prison !',
  'bubble.speeding': '3 doubles : excès de vitesse !',
  'bubble.free': 'Libre !',

  // ---------- under the board: the players, my properties ----------
  'side.players': 'Joueurs',
  'side.myProps': 'Tes propriétés',
  'side.noProps': 'Rien pour l\'instant. Arrête-toi sur une propriété libre pour l\'acheter.',
  'side.watching': 'Tu regardes cette partie. Tu joueras la suivante.',
  'side.noPropsThem': 'Aucune propriété.',
  'side.canBuild': 'groupe complet : construis !',
  'side.allOf': 'groupe complet',
  'side.owned': '{n} sur {total}',
  'side.trading': '{a} et {b} échangent',
  'side.houses': 'encore {n} maisons à la banque',
  'side.hotels': 'encore {n} hôtels à la banque',
  'side.pot': '{amount} dans la cagnotte',
  'where.on': 'sur {square}',
  'where.jail': 'en prison',

  // ---------- the card of a square ----------
  'deed.title': 'TITRE DE PROPRIÉTÉ',
  'deed.titlePlain': 'TITRE',
  'deed.rent': 'Loyer',
  'deed.withSet': 'Loyer avec le groupe complet',
  'deed.withHouses': p => `Avec ${p.n} maison${s(p.n)}`,
  'deed.withHotel': 'Avec un hôtel',
  'deed.houseCost': 'Prix d\'une maison',
  'deed.rails': p => `Loyer avec ${p.n} gare${p.n === 1 ? '' : 's'} possédée${s(p.n)}`,
  'deed.util1': 'Une compagnie : loyer = 4 × les dés.',
  'deed.util2': 'Les deux : loyer = 10 × les dés.',
  'deed.mortgage': 'Valeur hypothécaire',
  'deed.ownedBy': 'À {name}',
  'deed.forSale': 'À vendre · {amount}',
  'deed.mortgaged': 'hypothéquée',
  'deed.mortgagedShort': 'H',
  'deed.build': 'Construire une maison · {amount}',
  'deed.buildHotel': 'Construire un hôtel · {amount}',
  'deed.sell': 'Vendre un bâtiment · +{amount}',
  'deed.doMortgage': 'Hypothéquer · +{amount}',
  'deed.unmortgage': 'Lever l\'hypothèque · {amount}',

  // ---------- auction ----------
  'auction.title': 'Enchères',
  'auction.lead': 'La meilleure offre quand le chrono est fini l\'emporte.',
  'auction.high': 'Meilleure offre : {amount} par {name}',
  'auction.noBids': 'Pas encore d\'offre',
  'auction.yourCash': 'Tu as {amount}',
  'auction.custom': 'Ton offre',
  'auction.bid': 'Enchérir',
  'bid.add': 'Monter à {amount}',
  'auction.pass': 'Abandonner',
  'auction.hide': 'Masquer pour l\'instant',
  'auction.youreOut': 'Tu as abandonné ces enchères.',
  'auction.watching': 'Tu regardes ces enchères.',
  'auction.outList': 'Ont abandonné :',
  'auction.aria': 'encore {n} s',

  // ---------- trades ----------
  'trade.title': 'Échange',
  'trade.pick': 'Échange avec',
  'trade.with': 'Échanger avec {name}',
  'trade.youGive': 'Tu donnes',
  'trade.theyGive': '{name} donne',
  'trade.cash': 'Argent',
  'trade.cards': 'Cartes prison',
  'trade.cardsN': p => `${p.n} carte${s(p.n)} « Libéré de prison »`,
  'trade.noProps': 'Aucune propriété à échanger.',
  'trade.nothing': 'Rien',
  'trade.send': 'Envoyer l\'offre',
  'offer.title': '{name} te propose un échange',
  'offer.youGet': 'Tu reçois',
  'offer.youGive': 'Tu donnes',
  'offer.accept': 'Accepter',
  'offer.decline': 'Refuser',

  // ---------- the end ----------
  'results.youWin': 'Tu as gagné !',
  'results.wins': '{name} gagne !',
  'results.byTime': 'Temps écoulé : classement par fortune totale (argent, propriétés, bâtiments).',
  'results.byBankrupt': 'Dernier debout. Tous les autres ont fait faillite.',
  'results.again': 'Rejouer',
  'results.lobby': 'Retour au salon',
  'results.waitHost': 'En attente de {name}…',
  'results.worth': 'Fortune totale',
  'fx.youWin': 'TU GAGNES !',
  'fx.winner': '{name} GAGNE !',

  'confirm.bankrupt': 'Tout abandonner ? Touche encore',

  'toast.debt': 'Tu dois {amount} : vends ou hypothèque pour payer',
  'toast.bankrupt': '{name} fait faillite !',
  'toast.tradeDone': 'Échange conclu entre {a} et {b}',
  'toast.tradeDeclined': '{name} a refusé ton offre',
  'toast.offerSent': 'Offre envoyée à {name}',
  'toast.timeout': 'Temps écoulé : le pilote auto a joué pour toi',
  'toast.paidRent': 'Tu as payé {amount} de loyer à {name} pour {square}',
  'toast.owedRent': 'Tu dois {amount} de loyer à {name} pour {square}',
  'toast.gotRent': '{name} t\'a payé {amount} de loyer pour {square}',

  // ---------- what the choice in front of you means ----------
  'explain.watching': 'Tu regardes. Touche une case pour lire sa carte.',
  'explain.wait': 'On attend {name}. En attendant, touche les cases pour les lire, ou propose un échange.',
  'explain.auction': 'Personne ne l\'a achetée, donc tout le monde enchérit. La meilleure offre quand le chrono est fini l\'emporte.',
  'explain.roll': 'Lance les deux dés : ton pion avance d\'autant de cases, dans le sens des aiguilles d\'une montre.',
  'explain.doubles': 'Tu as fait un double : tu rejoues ! Relance.',
  'explain.jail': 'Fais un double pour sortir gratuitement, ou paie 50 € (ou utilise une carte) et lance normalement. Après 3 essais ratés, tu paies quand même.',
  // court : sur un téléphone, trois lignes seulement tiennent sous les dés (la carte a les chiffres)
  'explain.buy.street': '{square} est libre. Achète-la : quiconque s\'y arrête te paie un loyer.',
  'explain.buy.rail': '{square} est libre. Achète-la : quiconque s\'y arrête te paie, plus par gare possédée.',
  'explain.buy.util': '{square} est libre. Achète-la : quiconque s\'y arrête te paie 4 × son lancer.',
  'explain.orAuction': 'Ou mets-la aux enchères : tout le monde peut enchérir.',
  'explain.orSkip': 'Ou passe.',
  'explain.done': 'Ton coup est fini. Touche « Finir le tour ». (Tu peux aussi toucher tes propriétés pour hypothéquer, ou faire un échange avant.)',
  'explain.doneBuild': 'Tu as un groupe de couleur complet ! Touche une de ses rues (en bas ou sur le plateau) pour construire des maisons, puis finis ton tour.',

  // ---------- first game ----------
  'intro.title': 'Le Monopoly en 30 secondes',
  'intro.you': 'Voici ton pion sur le plateau : il porte l\'étiquette TOI et ta couleur.',
  'intro.go': 'On joue !',
  'intro.more': 'Toutes les règles',
  'intro.steps': `
    <li><b>Lance les dés</b> à ton tour. Ton pion fait le tour du plateau. Passer par <b>Départ</b> te rapporte 200 €.</li>
    <li><b>Propriété libre ?</b> Achète-la. Ensuite, chaque joueur qui s'y arrête <b>te</b> paie un loyer.</li>
    <li><b>Celle d'un autre ?</b> Tu lui paies le loyer. C'est comme ça qu'on se ruine.</li>
    <li><b>Tout une couleur</b> à toi ? Touche une de ses rues pour construire des maisons : les loyers explosent.</li>
    <li><b>Tu gagnes</b> si tu es le dernier à avoir de l'argent, ou le plus riche quand le chrono en haut est fini.</li>
    <li>Le centre du plateau dit toujours ce qui vient de se passer et ce que tu peux faire. Touche une case pour lire sa carte.</li>`,

  // ---------- game log ----------
  'ev.start': 'La partie commence. {name} joue en premier.',
  'ev.dealt': '{name} reçoit {square}',
  'ev.turn': p => (p.me ? '— À toi —' : `— Tour de ${p.name} —`),
  'ev.roll': p => `${p.name} fait ${p.dice} = ${p.total}`,
  'ev.move': '{name} va sur {to}',
  'ev.collect': p => `${p.name} reçoit ${p.amount}${p.reason === 'go' ? ' en passant par Départ' : p.reason === 'parking' ? ' du Parc gratuit' : ''}`,
  'ev.buy': '{name} achète {square} pour {amount}',
  'ev.decline': '{name} n\'achète pas {square}',
  'ev.rent': '{name} paie {amount} de loyer à {owner} pour {square}',
  'ev.tax': '{name} paie {amount} : {square}',
  'ev.card': '{deck} : <i>{card}</i>',
  'ev.jail': '{name} va en prison',
  'ev.jailFree': p => `${p.name} sort de prison${p.how === 'doubles' ? ' grâce à un double' : p.how === 'card' ? ' avec une carte' : ' en payant'}`,
  'ev.jailStay': p => `${p.name} reste en prison (essai ${p.tries} sur 3)`,
  'ev.speeding': 'Trois doubles d\'affilée : {name} est pris en excès de vitesse !',
  'ev.auction': '{square} est mis aux enchères',
  'ev.bid': '{name} offre {amount}',
  'ev.auctionPass': '{name} abandonne les enchères',
  'ev.auctionWon': '{name} remporte {square} pour {amount}',
  'ev.auctionNone': 'Personne n\'enchérit : {square} reste à la banque',
  'ev.build': p => `${p.name} construit ${p.houses === 5 ? 'un hôtel' : 'une maison'} sur ${p.square}`,
  'ev.sell': '{name} vend un bâtiment sur {square} pour {amount}',
  'ev.mortgage': '{name} hypothèque {square} pour {amount}',
  'ev.unmortgage': '{name} lève l\'hypothèque de {square}',
  'ev.debt': '{name} doit {amount} et doit trouver l\'argent',
  'ev.paid': '{name} paie {amount} à {to}',
  'ev.bankrupt': p => `${p.name} fait faillite${p.heir ? ` : tout revient à ${p.to}` : ''}`,
  'ev.tradeOffer': '{name} propose un échange à {target}',
  'ev.tradeDone': '{name} et {target} ont conclu un échange',
  'ev.tradeDeclined': '{name} refuse l\'échange',
  'ev.tradeCancelled': '{name} retire son offre',
  'ev.tradeFailed': 'L\'échange entre {name} et {target} est tombé à l\'eau',
  'ev.timeout': '{name} n\'a plus de temps',
  'ev.gameOver': 'Partie terminée ! {winner} gagne.',

  // ---------- server system messages ----------
  'sys.monoOn': p => (p.minutes ? `C'est parti ! ${p.minutes} minutes, puis le plus riche gagne.` : 'C\'est parti ! Le dernier debout gagne.'),

  // the server's answers, in our own words (some are also checked here before asking)
  'err.gameIsOver': 'La partie est terminée',
  'err.waitGameEnd': 'Attends la fin de cette partie',
  'err.rollFirst': 'Lance d\'abord les dés',
  'err.alreadyRolled': 'Tu as déjà lancé les dés',
  'err.notInJail': 'Tu n\'es pas en prison',
  'err.noJailCard': 'Tu n\'as pas de carte « Libéré de prison »',
  'err.nothingToBuy': 'Il n\'y a rien à acheter ici',
  'err.decideFirst': 'Achète-la ou mets-la aux enchères d\'abord',
  'err.cantAfford': 'Tu n\'as pas assez d\'argent',
  'err.auctionRunning': 'Attends la fin des enchères',
  'err.noAuction': 'Il n\'y a pas d\'enchères',
  'err.bidTooLow': p => `Offre plus de ${p.min}`,
  'err.youPassed': 'Tu as abandonné ces enchères',
  'err.notYours': 'Cette propriété n\'est pas à toi',
  'err.notAStreet': 'On ne construit que sur les rues',
  'err.needGroup': 'Il te faut tout le groupe de couleur pour construire',
  'err.groupMortgaged': 'Lève d\'abord les hypothèques de ce groupe',
  'err.buildEvenly': 'Construis de façon égale : d\'abord sur les autres rues du groupe',
  'err.sellEvenly': 'Vends de façon égale : d\'abord sur les autres rues du groupe',
  'err.maxBuilt': 'Cette rue a déjà un hôtel',
  'err.noBuildings': 'Il n\'y a rien à vendre ici',
  'err.noHousesLeft': 'La banque n\'a plus de maisons',
  'err.noHotelsLeft': 'La banque n\'a plus d\'hôtels',
  'err.sellBuildingsFirst': 'Vends d\'abord les bâtiments de ce groupe',
  'err.alreadyMortgaged': 'Déjà hypothéquée',
  'err.notMortgaged': 'Pas hypothéquée',
  'err.inDebt': p => `Trouve d'abord ${p.amount} : vends des bâtiments ou hypothèque, puis paie`,
  'err.noDebt': 'Tu ne dois rien',
  'err.cantPayYet': 'Tu ne peux toujours pas payer : vends, hypothèque ou déclare faillite',
  'err.tradeBusy': 'Un autre échange attend une réponse',
  'err.noTrade': 'Il n\'y a pas d\'échange en cours',
  'err.badTrade': 'Cet échange n\'est plus possible',
  'err.emptyTrade': 'Mets quelque chose dans l\'échange',
  'err.tradeSelf': 'Choisis un autre joueur',

  'rules.title': 'Comment jouer au Monopoly',
  'rules.html': `
    <h3>But du jeu</h3>
    <p>Être le dernier joueur pas en faillite, ou le plus riche à la fin du temps (argent + propriétés + bâtiments).</p>
    <h3>Ton tour</h3>
    <ul>
      <li><b>Lance</b> les dés et avance. Passer par <b>Départ</b> rapporte 200 €.</li>
      <li>Propriété libre : <b>achète-la</b>, ou laisse-la partir aux <b>enchères</b> où tout le monde enchérit (toi aussi).</li>
      <li>Propriété d'un autre : paie le <b>loyer</b>. Posséder tout un groupe de couleur double le loyer des terrains nus.</li>
      <li>Un <b>double</b> fait rejouer. Trois doubles d'affilée envoient en prison.</li>
      <li>Les cartes Chance et Caisse de communauté font ce qu'elles disent.</li>
    </ul>
    <h3>Prison</h3>
    <p>Paie 50 €, utilise une carte « Libéré de prison », ou tente un double. Après 3 échecs tu paies 50 € et tu avances.</p>
    <h3>Construire</h3>
    <ul>
      <li>Il faut tout un groupe de couleur pour construire. Construis de façon <b>égale</b> : une maison sur chaque avant une deuxième.</li>
      <li>Quatre maisons deviennent un <b>hôtel</b>. La banque n'a que 32 maisons et 12 hôtels.</li>
      <li>Touche une case du plateau ou une de tes propriétés pour voir sa carte et construire, vendre ou hypothéquer.</li>
    </ul>
    <h3>Pas assez d'argent</h3>
    <p>Tu ne peux pas payer ? Vends des bâtiments (moitié prix) ou <b>hypothèque</b> des propriétés (moitié de leur prix, pas de loyer tant qu'elles sont hypothéquées, +10 % pour rembourser). Si ça ne suffit pas, c'est la faillite : tes biens vont à ton créancier.</p>
    <h3>Échanges</h3>
    <p>Touche <b>Échanger</b> au-dessus des joueurs, ou un joueur, pour proposer propriétés, argent et cartes prison. Il accepte ou refuse.</p>
    <h3>Bots et clavier</h3>
    <ul>
      <li>Les bots occupent des places et achètent, enchérissent, construisent et échangent seuls. Si quelqu'un se déconnecte, le pilote auto joue pour lui après 10 s. Rouvre la page pour revenir.</li>
      <li>Clavier : <code>R</code>/<code>Espace</code> lancer · <code>B</code> acheter · <code>A</code> enchères · <code>E</code> finir le tour · <code>T</code> discussion.</li>
    </ul>`,

  ...listKeys('sq', SQ_FR),
  ...shortKeys(SHORT_FR),
  ...listKeys('chance', CHANCE_FR),
  ...listKeys('chest', CHEST_FR),
};

const DICTS = { en, fr };
addStrings(DICTS);

export { DICTS };

export const sqName = i => t(`sq.${i}`);
// What fits on a square of the board, when the full name doesn't.
export const sqShort = i => (has(`sq.${i}.short`) ? t(`sq.${i}.short`) : sqName(i));

// $1,500 in English, 1 500 € in French
export function money(n) {
  const v = Math.round(Number(n) || 0);
  return getLang() === 'fr' ? `${v.toLocaleString('fr-FR')} €` : `${v < 0 ? '-' : ''}$${Math.abs(v).toLocaleString('en-US')}`;
}

export { t, has, getLang, setLang, onLangChange, applyStatic } from '../../../shared/i18n.js';
