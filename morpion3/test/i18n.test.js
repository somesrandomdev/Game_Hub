'use strict';

const { gameTests } = require('../../test/i18n.helper');

gameTests('morpion3', {
  families: {
    'res.reason.': ['line', 'blocked', 'repetition', 'limit', 'leave'],
    'ev.': ['roundStart', 'place', 'move', 'roundOver', 'timeout', 'leave'],
  },
});
