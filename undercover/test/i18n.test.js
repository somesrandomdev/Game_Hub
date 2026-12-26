'use strict';

const { gameTests } = require('../../test/i18n.helper');

gameTests('undercover', {
  families: {
    'role.': ['civilian', 'undercover', 'mrWhite'],
    'res.side.': ['civilians', 'undercover', 'mrWhite', 'impostors'],
    'res.reason.': ['impostorsOut', 'survived', 'whiteGuessed'],
    'ev.': ['roundStart', 'clue', 'voteOpen', 'tie', 'eliminated', 'whiteGuess', 'roundOver', 'timeout', 'leave'],
  },
});
