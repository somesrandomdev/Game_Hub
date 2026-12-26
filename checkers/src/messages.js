'use strict';

// Checkers / International Draughts error and system messages.

const { GameError, addMessages } = require('../../lib/messages');

const ERRORS = {
  noPieceHere: 'Select one of your pieces first',
  illegalMove: 'That square is not a legal move',
  mustCapture: 'Capturing is mandatory',
  mustMaxCapture: 'You must take the move that captures the most pieces',
  continueChain: 'Finish your capture sequence with the same piece',
  waitRoundEnd: 'Wait for the round to end',
  roundIsOver: 'The round is over',
};

const SYSTEM = {
  checkersOn: p => (p.variant === 1 ? 'Checkers (8×8) started!' : 'International Draughts (10×10) started!'),
};

addMessages({ errors: ERRORS, system: SYSTEM });

module.exports = { GameError, ERRORS, SYSTEM };
