'use strict';

// 3 Pions (Three Men's Morris / Tapatan) error and system messages.

const { GameError, addMessages } = require('../../lib/messages');

const ERRORS = {
  badNode: 'Invalid board position',
  spotTaken: 'That intersection is already occupied',
  notPlacing: 'All 3 pieces are already on the board — move one instead',
  notMoving: 'Place all 3 of your pieces first',
  notYourPiece: 'Select one of your own pieces',
  notAdjacent: 'Move along a line to an adjacent empty intersection',
  m3RoundOver: 'The round is over',
  m3WaitRound: 'Wait for the round to end',
};

const SYSTEM = {
  morpionOn: p => `3 Pions started! First to ${p.target}.`,
};

addMessages({ errors: ERRORS, system: SYSTEM });

module.exports = { GameError, ERRORS, SYSTEM };
