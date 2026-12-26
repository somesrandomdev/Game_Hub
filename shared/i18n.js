// Every language the hub and the three games share: the home and lobby screens, the chat,
// the menu, who may join, and everything the server can say. A game adds its own words with
// addStrings(). Values are strings with {placeholders} or functions of params (plurals, grammar).
// HTML is only produced by a few keys (rules, log lines); callers escape names first.

const en = {
  // ---------- chrome ----------
  'lang.next': 'Français',
  'lang.switchTo': 'Switch to French',
  'home.allGames': 'All games',
  'top.room': 'Room',
  'top.menu': 'Menu',
  'title.chat': 'Chat and game log',
  'menu.title': 'Menu',
  'you': 'You',
  'someone': 'Someone',
  'theHost': 'the host',
  'state.on': 'On',
  'state.off': 'Off',

  // ---------- home ----------
  'home.name': 'Your name',
  'home.namePh': 'e.g. Sam',
  'home.create': 'Create a room',
  'home.or': 'or join a friend',
  'home.code': 'Room code',
  'home.join': 'Join',
  'home.friendsFrom': 'Friends join from',
  'home.lookingUp': 'Looking up addresses…',
  'home.howTo': 'How to play',
  'rooms.open': 'Open rooms',
  'rooms.empty': 'No room to join yet. Create one!',
  'rooms.rejoin': 'Rejoin as {name}',
  'rooms.rejoinTag': 'yours',
  'rooms.desc': p => `${p.host}'s room · ${p.n} player${s(p.n)}`,
  'rooms.status.lobby': 'lobby',
  'rooms.status.playing': 'in game',
  'rooms.status.finished': 'finished',
  'rooms.privacy.locked': 'with a code',
  'rooms.privacy.approval': 'ask first',

  // ---------- who may join ----------
  'privacy.label': 'Who can join?',
  'privacy.open': 'Anyone',
  'privacy.locked': 'With a code',
  'privacy.approval': 'Ask me first',
  'privacy.open.hint': 'The room is listed: anyone walks in.',
  'privacy.locked.hint': 'Only people with the 4-digit code, or your invite link.',
  'privacy.approval.hint': 'You say yes to each player.',
  'privacy.pin': '4-digit code',
  'privacy.pinPh': '4 digits',
  'privacy.badPin': 'Use exactly 4 digits',
  'privacy.yourCode': 'Code {pin}',
  'privacy.newCode': 'Change code',
  'privacy.save': 'Save',
  'privacy.newCodeNote': 'A new code breaks the old invite link.',
  'privacy.pinDead': 'Too many wrong tries: this code is locked. Set a new one.',
  'privacy.hostDecides': '{name} decides who can join.',
  'privacy.askHost': 'Only people with the code can get in. Ask the host for it.',
  'pin.title': 'Private room',
  'pin.text': 'Ask the host for its 4-digit code.',
  'pin.go': 'Enter',

  // ---------- asking to join ----------
  'req.wants': '{name} wants to join',
  'req.letIn': 'Let in',
  'req.no': 'No',
  'req.more': p => `+${p.n} more`,
  'req.waiting': 'Waiting for {host} to let you in…',
  'req.mayTake': 'They see your request on their screen. You can keep waiting or give up.',
  'req.cancel': 'Give up',
  'req.declined': 'The host said no',
  'req.closed': 'The host stopped taking new players',
  'req.noAnswer': 'Nobody answered. Try again later.',

  // ---------- lobby ----------
  'lobby.players': 'Players',
  'lobby.count': '{n} of {max}',
  'lobby.addBot': 'Add bot',
  'lobby.rules': 'Rules',
  'lobby.invite': 'Invite friends',
  'lobby.scan': 'Scan to join this room',
  'lobby.inviteHint': 'Send them this link:',
  'lobby.orCode': '…or they open the site and type the code {code}.',
  'lobby.otherAddresses': 'Other addresses',
  'lobby.linkNote': 'This link gets in without the code.',
  'lobby.youPick': 'you pick',
  'lobby.hostPicks': 'host picks',
  'lobby.needPlayers': p => `Need ${p.n || 2}+ players`,
  'lobby.hint': 'Add a bot or wait for a friend: everyone listed plays.',
  'lobby.waiting': 'Waiting for {name} to start…',
  'lobby.remove': 'Remove {name}',
  'invite.copy': 'Copy invite link',
  'invite.share': 'Share link',
  'invite.copied': 'Invite link copied',
  'invite.codeCopied': 'Room code copied',
  'rules.title': 'How to play',
  'rules.ok': 'Got it',
  // The rules every game shares. A game keeps only its own rules (its rules.html); the
  // shell prints the three parts around it, in one sheet.
  'rules.setup.html': `
    <h3>Getting everyone in</h3>
    <ol>
      <li>One PC runs <code>start.bat</code> (that's the server).</li>
      <li>Everyone must be on the <b>same network</b>: the same Wi-Fi router, <i>or</i> turn on <b>Windows Mobile Hotspot</b> (Settings → Network → Mobile hotspot) and have friends join it. The router doesn't need internet.</li>
      <li>Friends open the address shown (like <code>http://192.168.1.8:3000</code>) in any browser, including phones.</li>
      <li>Can't connect? Run <code>allow-firewall.bat</code> once on the server PC, or click "Allow" on the Windows Firewall popup.</li>
    </ol>
  `,
  'rules.who.html': `
    <h3>Who can join</h3>
    <p>When you create a room you choose: <b>Anyone</b> (the room is listed and anyone walks in), <b>With a code</b> (friends need the 4-digit code, or the invite link the host copies from the lobby: it gets them in without the code), or <b>Ask me first</b> (you get a request on your screen and let each player in). The host can change this in the lobby at any time.</p>
  `,
  'rules.voice.html': `
    <h3>Voice chat</h3>
    <p>Open the menu and choose <b>Join the voice chat</b> to talk with the table, then tap the mic button at the top (or press <b>V</b>) to mute. The mic needs the secure <b>online link</b> (https://) or the server PC itself; on a plain Wi-Fi address you can still listen. Whoever is talking gets a ring around their avatar.</p>
  `,
  'modal.cancel': 'Cancel',
  'modal.close': 'Close',
  'tag.host': 'Host',
  'tag.you': 'You',
  'tag.bot': 'Bot',
  'tag.away': 'Away',
  'confirm.sure': 'Sure?',
  'confirm.leave': 'Tap again to leave',
  'confirm.end': 'Tap again: end for everyone',

  // ---------- menu ----------
  'menu.voice.join': 'Join the voice chat',
  'menu.voice.leave': 'Leave the voice chat',
  'menu.sound': 'Sound',
  'menu.fx': 'Effects',
  'menu.mic': 'Microphone',
  'menu.language': 'Language',
  'menu.rules': 'How to play',
  'menu.fullscreen': 'Fullscreen',
  'menu.end': 'End the game for everyone',
  'menu.pause': 'Pause the game',
  'menu.resume': 'Resume the game',
  'pause.title': 'Paused',
  'pause.by': '{name} paused the game',
  'pause.byMe': 'You paused the game',
  'pause.wait': 'Waiting for the host to resume',
  'pause.resume': 'Resume',
  'menu.leave': 'Leave room',
  'menu.copyLink': 'Copy link',
  'menu.scores': 'Scoreboard',
  'toast.fxOn': 'Effects on',
  'toast.fxOff': 'Effects off: calm mode',
  'toast.fullscreenNA': 'Fullscreen is not available here',
  'toast.lang': 'Language: English',

  // ---------- chat drawer ----------
  'drawer.chat': 'Chat',
  'drawer.log': 'Game log',
  'drawer.close': 'Close',
  'chat.empty': 'No messages yet. Say hi!',
  'log.empty': 'Nothing has happened yet.',
  'chat.placeholder': 'Say something…',
  'chat.send': 'Send',

  // ---------- addresses & connection ----------
  'addr.online': 'Online link, works from anywhere',
  'addr.onlineWait': 'Opening the online link…',
  'addr.none': 'No network found on the server PC. Connect it to Wi-Fi or turn on Mobile Hotspot.',
  'addr.weak': 'may not work',
  'btn.copy': 'Copy',
  'conn.reconnecting': 'Connection lost. Reconnecting…',
  'err.connection': 'Connection problem, try again',
  'err.requestFailed': 'Request failed ({status})',

  // ---------- what the server refuses ----------
  'err.needTwoPlayers': 'Need at least 2 players',
  'err.needTwoBot': 'Need at least 2 players: add a bot!',
  'err.tooManyPlayers': p => `This game takes at most ${p.max} players`,
  'err.roundNotOver': 'The round is not over',
  'err.notInGame': 'You are not in this game',
  'err.notYourTurn': 'Not your turn',
  'err.hostOnly': 'Only the host can do that',
  'err.paused': 'The game is paused',
  'err.gameOver': 'The game is over',
  'err.noGame': 'No game in progress',
  'err.rulesBetweenGames': 'Change the rules between two games',
  'err.roomFull': 'The room is full',
  'err.roomFullMax': p => `That room is full (${p.max || 10} players max)`,
  'err.tooManyRooms': 'Too many rooms open on the server, try again later',
  'err.tooManyOwnRooms': 'You already have {max} rooms open. Leave one first (empty rooms close by themselves after a few minutes)',
  'err.noSuchPlayer': 'No such player',
  'err.useLeave': 'Use Leave instead',
  'err.gameRunning': 'A game is already in progress',
  'err.unknownReaction': 'Unknown reaction',
  'err.unknownAction': 'Unknown action',
  'err.unknownGame': 'Unknown game',
  'err.wrongGame': 'That room plays another game',
  'err.requestTooLarge': 'Request too large',
  'err.badJson': 'Invalid data',
  'err.unsupportedMediaType': 'The server refused that request',
  'err.roomNotFound': p => `No room called ${p.code || '(none)'}`,
  'err.memberNotFound': 'Room or player not found',
  'err.sessionExpired': 'Session expired',
  'err.notFound': 'Not found',
  'err.methodNotAllowed': 'Method not allowed',
  'err.serverError': 'Server error',
  'err.needPin': 'This room needs its 4-digit code',
  'err.badPin': 'Wrong code',
  'err.pinLocked': p => `Too many wrong codes: try again in ${p.minutes} min`,
  'err.pinDead': 'Too many wrong codes: this one is locked. Ask the host for a new one.',
  'err.badPrivacy': 'Unknown privacy setting',
  'err.tooManyRequests': 'Too many people are already waiting to join',
  'err.noSuchRequest': 'That request is already answered',
  'err.askCooldown': 'The host turned you down: wait a moment before asking again',
  'err.kicked': 'The host removed you from this room',
  'err.voiceFirst': 'Join the voice chat first',
  'err.voiceFull': 'Voice chat is full ({max} players max)',
  'err.rateLimited': 'Too many requests: slow down a little',
  'err.tooManyConnections': 'Too many open connections',
  'err.badHost': 'This address is not allowed: open the game at one of the addresses the server shows',

  // ---------- toasts ----------
  'toast.enterName': 'Enter your name first',
  'toast.enterNameJoin': 'Enter your name, then join room {code}',
  'toast.pressJoin': 'Press Join to enter room {code}',
  'toast.codeLength': 'Room codes have 4 letters',
  'toast.roomGone': 'That room is gone (maybe the server restarted).',
  'toast.left': 'You left the room',
  'toast.copied': 'Copied!',
  'kick.kicked': 'The host removed you from this room',
  'kick.left': 'You left the room',

  // ---------- voice chat ----------
  'voice.join': 'Join the voice chat',
  'voice.leave': 'Leave the voice chat',
  'voice.mute': 'Mute your mic (V)',
  'voice.unmute': 'Unmute your mic (V)',
  'voice.onTag': 'In the voice chat',
  'voice.mutedTag': 'In the voice chat, mic off',
  'voice.needHttps': 'The mic only works on the secure online link (https://) or on the server PC: you can listen, not talk',
  'voice.noMic': 'No microphone access: you can listen, not talk',
  'voice.unsupported': 'This browser does not support voice chat',

  // ---------- what the server says (the English text comes from the server) ----------
  'sys.created': '{name} created the room',
  'sys.joined': p => `${p.name} joined${p.waiting ? ' — they join in at the next game' : ''}`,
  'sys.botJoined': p => `${p.name} joined${p.waiting ? ' (next game)' : ''}`,
  'sys.removed': '{name} was removed',
  'sys.left': '{name} left',
  'sys.connected': '{name} is back',
  'sys.newHost': '{name} is now the host',
  'sys.paused': '{name} paused the game',
  'sys.resumed': '{name} resumed the game',
  'sys.pinDead': 'Too many wrong codes were tried: the code is locked. Set a new one.',
  'sys.lobby': 'Back to the lobby',
};

const fr = {
  // ---------- cadre ----------
  'lang.next': 'English',
  'lang.switchTo': 'Passer en anglais',
  'home.allGames': 'Tous les jeux',
  'top.room': 'Salle',
  'top.menu': 'Menu',
  'title.chat': 'Discussion et historique',
  'menu.title': 'Menu',
  you: 'Toi',
  someone: 'Quelqu\'un',
  theHost: 'l\'hôte',
  'state.on': 'Oui',
  'state.off': 'Non',

  // ---------- accueil ----------
  'home.name': 'Ton prénom',
  'home.namePh': 'ex. Léa',
  'home.create': 'Créer une salle',
  'home.or': 'ou rejoins un ami',
  'home.code': 'Code de la salle',
  'home.join': 'Rejoindre',
  'home.friendsFrom': 'Tes amis se connectent via',
  'home.lookingUp': 'Recherche des adresses…',
  'home.howTo': 'Comment jouer',
  'rooms.open': 'Salles ouvertes',
  'rooms.empty': 'Aucune salle à rejoindre pour l\'instant. Crées-en une !',
  'rooms.rejoin': 'Revenir en tant que {name}',
  'rooms.rejoinTag': 'la tienne',
  'rooms.desc': p => `Salle de ${p.host} · ${p.n} joueur${s(p.n)}`,
  'rooms.status.lobby': 'salon',
  'rooms.status.playing': 'en jeu',
  'rooms.status.finished': 'terminée',
  'rooms.privacy.locked': 'avec un code',
  'rooms.privacy.approval': 'sur demande',

  // ---------- qui peut entrer ----------
  'privacy.label': 'Qui peut rejoindre ?',
  'privacy.open': 'Tout le monde',
  'privacy.locked': 'Avec un code',
  'privacy.approval': 'Sur demande',
  'privacy.open.hint': 'La salle est dans la liste : n\'importe qui peut entrer.',
  'privacy.locked.hint': 'Seuls ceux qui ont le code à 4 chiffres, ou ton lien d\'invitation.',
  'privacy.approval.hint': 'Tu dis oui à chaque joueur.',
  'privacy.pin': 'Code à 4 chiffres',
  'privacy.pinPh': '4 chiffres',
  'privacy.badPin': 'Il faut exactement 4 chiffres',
  'privacy.yourCode': 'Code {pin}',
  'privacy.newCode': 'Changer le code',
  'privacy.save': 'Enregistrer',
  'privacy.newCodeNote': 'Un nouveau code désactive l\'ancien lien d\'invitation.',
  'privacy.pinDead': 'Trop de mauvais essais : ce code est verrouillé. Choisis-en un nouveau.',
  'privacy.hostDecides': 'C\'est {name} qui décide qui peut rejoindre.',
  'privacy.askHost': 'Seuls ceux qui ont le code peuvent entrer. Demande-le à l\'hôte.',
  'pin.title': 'Salle privée',
  'pin.text': 'Demande son code à 4 chiffres à l\'hôte.',
  'pin.go': 'Entrer',

  // ---------- demander à entrer ----------
  'req.wants': '{name} veut rejoindre',
  'req.letIn': 'Laisser entrer',
  'req.no': 'Non',
  'req.more': p => `+${p.n} autre${p.n > 1 ? 's' : ''}`,
  'req.waiting': 'En attente : {host} doit te laisser entrer…',
  'req.mayTake': 'L\'hôte voit ta demande sur son écran. Tu peux attendre ou renoncer.',
  'req.cancel': 'Renoncer',
  'req.declined': 'L\'hôte a refusé',
  'req.closed': 'L\'hôte ne prend plus de nouveaux joueurs',
  'req.noAnswer': 'Personne n\'a répondu. Réessaie plus tard.',

  // ---------- salon ----------
  'lobby.players': 'Joueurs',
  'lobby.count': '{n} sur {max}',
  'lobby.addBot': 'Ajouter un bot',
  'lobby.rules': 'Règles',
  'lobby.invite': 'Inviter des amis',
  'lobby.scan': 'Scanne pour rejoindre la salle',
  'lobby.inviteHint': 'Envoie-leur ce lien :',
  'lobby.orCode': '…ou ils ouvrent le site et tapent le code {code}.',
  'lobby.otherAddresses': 'Autres adresses',
  'lobby.linkNote': 'Ce lien ouvre la porte sans le code.',
  'lobby.youPick': 'tu choisis',
  'lobby.hostPicks': 'l\'hôte choisit',
  'lobby.needPlayers': p => `Il faut ${p.n || 2} joueurs ou plus`,
  'lobby.hint': 'Ajoute un bot ou attends un ami : tous les joueurs de la liste jouent.',
  'lobby.waiting': 'En attente de {name}…',
  'lobby.remove': 'Retirer {name}',
  'invite.copy': 'Copier le lien d\'invitation',
  'invite.share': 'Partager le lien',
  'invite.copied': 'Lien d\'invitation copié',
  'invite.codeCopied': 'Code de salle copié',
  'rules.title': 'Comment jouer',
  'rules.ok': 'Compris',
  'rules.setup.html': `
    <h3>Rassembler tout le monde</h3>
    <ol>
      <li>Un PC lance <code>start.bat</code> : c'est le serveur.</li>
      <li>Tout le monde doit être sur le <b>même réseau</b> : le même routeur Wi-Fi, <i>ou</i> active le <b>point d'accès mobile Windows</b> (Paramètres → Réseau → Point d'accès mobile) et tes amis s'y connectent. Le routeur n'a pas besoin d'internet.</li>
      <li>Tes amis ouvrent l'adresse affichée (par ex. <code>http://192.168.1.8:3000</code>) dans n'importe quel navigateur, téléphone compris.</li>
      <li>Ça ne se connecte pas ? Lance <code>allow-firewall.bat</code> une fois sur le PC serveur, ou clique sur « Autoriser » dans la fenêtre du pare-feu Windows.</li>
    </ol>
  `,
  'rules.who.html': `
    <h3>Qui peut rejoindre</h3>
    <p>En créant une salle, tu choisis : <b>Tout le monde</b> (la salle est dans la liste, n'importe qui entre), <b>Avec un code</b> (il faut le code à 4 chiffres, ou le lien d'invitation que l'hôte copie dans le salon : il ouvre la porte sans le code), ou <b>Sur demande</b> (tu reçois une demande sur ton écran et tu laisses entrer chaque joueur). L'hôte peut changer ce réglage dans le salon à tout moment.</p>
  `,
  'rules.voice.html': `
    <h3>Chat vocal</h3>
    <p>Ouvre le menu et choisis <b>Rejoindre le chat vocal</b> pour parler avec la table, puis touche le bouton du micro en haut (ou <b>V</b>) pour le couper. Le micro demande le <b>lien en ligne</b> sécurisé (https://) ou le PC serveur lui-même ; sur une simple adresse Wi-Fi tu peux quand même écouter. Celui qui parle a un anneau autour de son avatar.</p>
  `,
  'modal.cancel': 'Annuler',
  'modal.close': 'Fermer',
  'tag.host': 'Hôte',
  'tag.you': 'Toi',
  'tag.bot': 'Bot',
  'tag.away': 'Absent',
  'confirm.sure': 'Sûr ?',
  'confirm.leave': 'Appuie encore pour quitter',
  'confirm.end': 'Encore une fois : terminer pour tous',

  // ---------- menu ----------
  'menu.voice.join': 'Rejoindre le chat vocal',
  'menu.voice.leave': 'Quitter le chat vocal',
  'menu.sound': 'Son',
  'menu.fx': 'Effets',
  'menu.mic': 'Micro',
  'menu.language': 'Langue',
  'menu.rules': 'Comment jouer',
  'menu.fullscreen': 'Plein écran',
  'menu.end': 'Terminer la partie pour tous',
  'menu.pause': 'Mettre en pause',
  'menu.resume': 'Reprendre la partie',
  'pause.title': 'Pause',
  'pause.by': '{name} a mis la partie en pause',
  'pause.byMe': 'Tu as mis la partie en pause',
  'pause.wait': 'En attente que l\'hôte relance',
  'pause.resume': 'Reprendre',
  'menu.leave': 'Quitter la salle',
  'menu.copyLink': 'Copier le lien',
  'menu.scores': 'Scores',
  'toast.fxOn': 'Effets activés',
  'toast.fxOff': 'Effets coupés : mode calme',
  'toast.fullscreenNA': 'Le plein écran n\'est pas disponible ici',
  'toast.lang': 'Langue : français',

  // ---------- discussion ----------
  'drawer.chat': 'Discussion',
  'drawer.log': 'Historique',
  'drawer.close': 'Fermer',
  'chat.empty': 'Pas encore de message. Dis bonjour !',
  'log.empty': 'Rien à signaler pour l\'instant.',
  'chat.placeholder': 'Dis quelque chose…',
  'chat.send': 'Envoyer',

  // ---------- adresses & connexion ----------
  'addr.online': 'Lien en ligne, marche de partout',
  'addr.onlineWait': 'Ouverture du lien en ligne…',
  'addr.none': 'Aucun réseau trouvé sur le PC serveur. Connecte-le au Wi-Fi ou active le point d\'accès mobile.',
  'addr.weak': 'peut ne pas marcher',
  'btn.copy': 'Copier',
  'conn.reconnecting': 'Connexion perdue. Reconnexion…',
  'err.connection': 'Problème de connexion, réessaie',
  'err.requestFailed': 'La requête a échoué ({status})',

  // ---------- notifications ----------
  'toast.enterName': 'Entre d\'abord ton prénom',
  'toast.enterNameJoin': 'Entre ton prénom, puis rejoins la salle {code}',
  'toast.pressJoin': 'Appuie sur Rejoindre pour entrer dans la salle {code}',
  'toast.codeLength': 'Les codes de salle ont 4 lettres',
  'toast.roomGone': 'Cette salle n\'existe plus (le serveur a peut-être redémarré).',
  'toast.left': 'Tu as quitté la salle',
  'toast.copied': 'Copié !',
  'kick.kicked': 'L\'hôte t\'a retiré de cette salle',
  'kick.left': 'Tu as quitté la salle',

  // ---------- chat vocal ----------
  'voice.join': 'Rejoindre le chat vocal',
  'voice.leave': 'Quitter le chat vocal',
  'voice.mute': 'Couper ton micro (V)',
  'voice.unmute': 'Rallumer ton micro (V)',
  'voice.onTag': 'Dans le chat vocal',
  'voice.mutedTag': 'Dans le chat vocal, micro coupé',
  'voice.needHttps': 'Le micro ne marche que sur le lien en ligne sécurisé (https://) ou sur le PC serveur : tu peux écouter, pas parler',
  'voice.noMic': 'Pas d\'accès au micro : tu peux écouter, pas parler',
  'voice.unsupported': 'Ce navigateur ne gère pas le chat vocal',

  // ---------- erreurs du serveur ----------
  'err.needTwoPlayers': 'Il faut au moins 2 joueurs',
  'err.needTwoBot': 'Il faut au moins 2 joueurs : ajoute un bot !',
  'err.tooManyPlayers': p => `Ce jeu se joue à ${p.max} joueurs maximum`,
  'err.roundNotOver': 'La manche n\'est pas terminée',
  'err.notInGame': 'Tu ne fais pas partie de cette partie',
  'err.notYourTurn': 'Ce n\'est pas ton tour',
  'err.hostOnly': 'Seul l\'hôte peut faire ça',
  'err.paused': 'La partie est en pause',
  'err.gameOver': 'La partie est terminée',
  'err.noGame': 'Aucune partie en cours',
  'err.rulesBetweenGames': 'Change les règles entre deux parties',
  'err.roomFull': 'La salle est pleine',
  'err.roomFullMax': p => `Cette salle est pleine (${p.max || 10} joueurs max)`,
  'err.tooManyRooms': 'Trop de salles ouvertes sur le serveur, réessaie plus tard',
  'err.tooManyOwnRooms': 'Tu as déjà {max} salles ouvertes. Quittes-en une d’abord (les salles vides se ferment toutes seules après quelques minutes)',
  'err.noSuchPlayer': 'Ce joueur n\'existe pas',
  'err.useLeave': 'Utilise plutôt « Quitter »',
  'err.gameRunning': 'Une partie est déjà en cours',
  'err.unknownReaction': 'Réaction inconnue',
  'err.unknownAction': 'Action inconnue',
  'err.unknownGame': 'Jeu inconnu',
  'err.wrongGame': 'Cette salle joue à un autre jeu',
  'err.requestTooLarge': 'Requête trop volumineuse',
  'err.badJson': 'Données invalides',
  'err.unsupportedMediaType': 'Requête refusée par le serveur',
  'err.roomNotFound': p => `Aucune salle avec le code ${p.code || '(vide)'}`,
  'err.memberNotFound': 'Salle ou joueur introuvable',
  'err.sessionExpired': 'Session expirée',
  'err.notFound': 'Introuvable',
  'err.methodNotAllowed': 'Méthode non autorisée',
  'err.serverError': 'Erreur du serveur',
  'err.needPin': 'Il faut le code à 4 chiffres de cette salle',
  'err.badPin': 'Mauvais code',
  'err.pinLocked': p => `Trop de mauvais codes : réessaie dans ${p.minutes} min`,
  'err.pinDead': 'Trop de mauvais codes : celui-ci est verrouillé. Demande à l\'hôte d\'en choisir un nouveau.',
  'err.badPrivacy': 'Réglage d\'accès inconnu',
  'err.tooManyRequests': 'Trop de monde attend déjà pour entrer',
  'err.noSuchRequest': 'Cette demande a déjà une réponse',
  'err.askCooldown': 'L\'hôte a refusé : attendre un peu avant de redemander',
  'err.kicked': 'L\'hôte t\'a retiré de cette salle',
  'err.voiceFirst': 'Rejoins d\'abord le chat vocal',
  'err.voiceFull': 'Le chat vocal est plein ({max} joueurs max)',
  'err.rateLimited': 'Trop de demandes : ralentis un peu',
  'err.tooManyConnections': 'Trop de connexions ouvertes',
  'err.badHost': 'Cette adresse n\'est pas acceptée : ouvre le jeu à une des adresses données par le serveur',

  // ---------- messages système ----------
  'sys.created': '{name} a créé la salle',
  'sys.joined': p => `${p.name} a rejoint la salle${p.waiting ? ' (jouera à la prochaine manche)' : ''}`,
  'sys.botJoined': p => `${p.name} a rejoint la salle${p.waiting ? ' (prochaine manche)' : ''}`,
  'sys.removed': '{name} a été retiré',
  'sys.left': '{name} est parti',
  'sys.connected': '{name} est de retour',
  'sys.newHost': '{name} est maintenant l\'hôte',
  'sys.paused': '{name} a mis la partie en pause',
  'sys.resumed': '{name} a relancé la partie',
  'sys.pinDead': 'Trop de mauvais codes ont été essayés : le code est verrouillé. Choisis-en un nouveau.',
  'sys.lobby': 'Retour au salon',
};

function s(n) { return n === 1 ? '' : 's'; }

const LANGS = ['en', 'fr'];
const PLATFORM = { en, fr };
const DICTS = { en, fr };   // the platform's words, then whatever games added

// Games (and the hub) bring their own words, under the same two languages.
export function addStrings({ en: addEn = {}, fr: addFr = {} } = {}) {
  Object.assign(en, addEn);
  Object.assign(fr, addFr);
}

// The language choice is shared by every game on this server.
function detect() {
  try {
    const saved = localStorage.getItem('gn.lang') || localStorage.getItem('uno.lang');
    if (LANGS.includes(saved)) return saved;
  } catch { /* storage blocked */ }
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  return nav.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

let lang = detect();
const listeners = [];

export { LANGS, DICTS, PLATFORM };

export function getLang() { return lang; }

export function has(key) { return key in DICTS[lang] || key in en; }

export function t(key, params = {}) {
  const v = DICTS[lang][key] ?? en[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(params);
  return v.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? ''));
}

export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  try { localStorage.setItem('gn.lang', lang); } catch { /* ignore */ }
  applyStatic();
  for (const fn of listeners) fn(lang);
}

export function onLangChange(fn) { listeners.push(fn); }

// Fill every element tagged with data-i18n* attributes.
export function applyStatic(root) {
  if (typeof document === 'undefined') return;   // words can be asked for outside a page (tests)
  root ??= document;
  document.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  // an HTML key this page doesn't have (a game's rules, on the hub) leaves the element empty
  for (const el of root.querySelectorAll('[data-i18n-html]')) el.innerHTML = has(el.dataset.i18nHtml) ? t(el.dataset.i18nHtml) : '';
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of root.querySelectorAll('[data-i18n-title]')) {
    const text = t(el.dataset.i18nTitle);
    el.title = text;
    el.setAttribute('aria-label', text);
  }
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const el of root.querySelectorAll('.lang-btn')) {
    el.textContent = t('lang.next');
    el.title = t('lang.switchTo');
    el.setAttribute('aria-label', el.title);
  }
}
