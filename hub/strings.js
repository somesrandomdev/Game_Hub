// The hub's own words, in English and in French. Everything the hub and the three games
// share (the rooms, the addresses, what the server can say) lives in shared/i18n.js.
// Values are strings with {placeholders} or functions of params (plurals, grammar).

export const STRINGS = {
  en: {
    tagline: 'Games to play with friends, side by side or miles apart. Share a code and play.',   // (a hyphen that doesn't break)
    'games.pick': 'Pick a game',
    'uno.desc': 'The card game. House rules, UNO Flip, bots, voice chat.',
    'uno.players': '2–10 players',
    'uno.time': '10–20 min',
    'mono.desc': 'Buy streets, build hotels, bankrupt your friends. Auctions, trades, bots.',
    'mono.players': '2–8 players',
    'mono.time': '30–90 min',
    'ludo.desc': 'Tournament mode: tables of 4, new opponents every round, first to the score wins.',
    'ludo.players': '2–16 players',
    'ludo.time': '5–10 min a round',
    'game.rooms': p => (p.n === 1 ? '1 room open' : `${p.n} rooms open`),
    'join.title': 'Join a friend',
    'join.desc': p => `${p.host}'s room · ${p.n}/${p.max} players`,
    'join.note': 'A room is open to anyone, unless its host asks for a 4-digit code or approves each player.',
    scan: 'Scan with a phone to open the games',
  },
  fr: {
    tagline: 'Des jeux entre amis, côte à côte ou à distance. Partage un code et joue.',
    'games.pick': 'Choisis un jeu',
    'uno.desc': 'Le jeu de cartes. Règles maison, UNO Flip, bots, chat vocal.',
    'uno.players': '2 à 10 joueurs',
    'uno.time': '10–20 min',
    'mono.desc': 'Achète des rues, construis des hôtels, ruine tes amis. Enchères, échanges, bots.',
    'mono.players': '2 à 8 joueurs',
    'mono.time': '30–90 min',
    'ludo.desc': 'Mode tournoi : tables de 4, nouveaux adversaires à chaque manche, le premier au score gagne.',
    'ludo.players': '2 à 16 joueurs',
    'ludo.time': '5–10 min par manche',
    'game.rooms': p => (p.n === 1 ? '1 salle ouverte' : `${p.n} salles ouvertes`),
    'join.title': 'Rejoindre un ami',
    'join.desc': p => `Salle de ${p.host} · ${p.n}/${p.max} joueurs`,
    'join.note': 'Une salle est ouverte à tous, sauf si son hôte demande un code à 4 chiffres ou accepte chaque joueur.',
    scan: 'Scanne avec un téléphone pour ouvrir les jeux',
  },
};
