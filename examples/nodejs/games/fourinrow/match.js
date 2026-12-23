// Play strategy.js against sample.js from every two-move opening, once per seat.
// The budget is passed to the strategy but not enforced. A slow strategy only
// slows the match down. Use practice to check the real client and its deadline.
// Usage: node games/fourinrow/match.js [budget in ms, default 100]
const sample = require('./sample')
const {checkChoice} = require('../../protocol/session')

function connected(board, seat) {
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const r3 = r + 3 * dr, c3 = c + 3 * dc
      if (r3 < 6 && c3 >= 0 && c3 < 7 &&
          [0, 1, 2, 3].every(i => board[(r + i * dr) * 7 + c + i * dc] === seat)) return true
    }
  }
  return false
}

// Return the winning seat, or 0 for a draw.
async function play(players, opening, budgetMs) {
  const board = Array(42).fill(0)
  for (let n = 0; n < 42; n++) {
    const seat = n % 2 + 1
    const legal = [0, 1, 2, 3, 4, 5, 6].filter(col => board[35 + col] === 0)
    let col = opening[n]
    if (col === undefined) {
      const turn = {t: 'turn', id: '0'.repeat(32), seat, think_ms: budgetMs,
        preset: 'single', width: 7, height: 6, board: [...board], legal: [...legal]}
      const signal = new AbortController().signal
      const choice = await players[seat - 1].choose(turn, {signal, budgetMs})
      col = legal[checkChoice(choice, legal.length)]
    }
    board[sample.landing(board, col) * 7 + col] = seat
    if (connected(board, seat)) return seat
  }
  return 0
}

async function main() {
  const budgetMs = Number(process.argv[2] ?? 100)
  if (!Number.isSafeInteger(budgetMs) || budgetMs <= 0) {
    throw Error('Expected a positive integer budget in milliseconds')
  }
  const strategy = require('./strategy')
  for (const mine of [1, 2]) {
    const total = {wins: 0, draws: 0, losses: 0}, lost = []
    for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) {
      const players = mine === 1 ? [strategy, sample] : [sample, strategy]
      const winner = await play(players, [a, b], budgetMs)
      total[winner === 0 ? 'draws' : winner === mine ? 'wins' : 'losses']++
      if (winner === 3 - mine) lost.push(a + '-' + b)
    }
    console.log(`Seat ${mine}: wins ${total.wins}, draws ${total.draws}, losses ${total.losses}`)
    if (lost.length) console.log('  Lost openings (columns): ' + lost.join(', '))
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1 })
module.exports = {play}
