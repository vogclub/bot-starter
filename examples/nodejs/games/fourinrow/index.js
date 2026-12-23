const {choose} = require('./strategy')
const {landing} = require('./sample')
const subprotocol = 'vog.fourinrow.v1'

// Synthetic positions use the same bottom-up order as a live turn.
function opening(...cols) {
  const board = Array(42).fill(0)
  let seat = 1
  for (const col of cols) {
    board[landing(board, col) * 7 + col] = seat
    seat = 3 - seat
  }
  const legal = [0, 1, 2, 3, 4, 5, 6].filter(col => landing(board, col) >= 0)
  return {t: 'turn', id: '0123456789abcdef0123456789abcdef', seat, think_ms: 1000,
    preset: 'single', width: 7, height: 6, board, legal}
}

function openings() {
  return [opening(), opening(0, 6, 1, 6, 2), opening(3, 0, 2, 0),
    opening(0, 0, 0, 0, 0, 0, 1, 5, 2, 6)]
}

function describe(turn, choice) {
  return 'Seat ' + turn.seat + ': choice ' + choice + ' → column ' + turn.legal[choice]
}

module.exports = {subprotocol, choose, openings, describe}
