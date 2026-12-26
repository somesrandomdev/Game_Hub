'use strict';

const { gameTests } = require('../../test/i18n.helper');

gameTests('checkers', {
  families: {
    'res.reason.': ['win', 'resign', 'repetition', 'fiftyMoves', 'leave'],
    'ev.': ['roundStart', 'move', 'capture', 'king', 'roundOver', 'timeout', 'leave'],
  },
});
