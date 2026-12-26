'use strict';

// Undercover error and system messages.

const { GameError, addMessages } = require('../../lib/messages');

const ERRORS = {
  needThreePlayers: 'Undercover needs at least 3 players — add bots or invite friends!',
  ucRoundOver: 'The round is over',
  ucWaitRound: 'Wait for the round to end',
  notCluePhase: 'It is not time to give clues',
  notVotePhase: 'Voting is not open right now',
  notWhiteGuess: 'Only Mr. White can guess right now',
  eliminated: 'You have been eliminated for this round',
  emptyClue: 'Enter a short clue (1–3 words)',
  wordForbidden: 'You cannot say your own secret word!',
  cantVoteSelf: 'You cannot vote for yourself',
  badTarget: 'Pick an active suspect',
  notInRunoff: 'Vote for one of the tied suspects',
  emptyGuess: 'Enter your guess for the Civilians\' word',
};

const SYSTEM = {
  undercoverOn: () => 'Undercover started! Keep your word secret.',
};

addMessages({ errors: ERRORS, system: SYSTEM });

module.exports = { GameError, ERRORS, SYSTEM };
