const {budget} = require('./session')

function opening(pieces = 10) {
  const board = {}
  for (let r=-8; r<=8; r++) for (let q=-8; q<=8; q++) {
    const axes = [q, r, -q-r]
    if (Math.min(...axes)<-4 && Math.max(...axes)>4) continue
    const edge = pieces === 15 && Math.abs(r) === 4 && Math.max(...axes.map(Math.abs)) <= 4
    const home = Math.abs(r)>4 || edge
    board[String.fromCharCode(q+105)+(r+9)] = home ? (r<0 ? 1 : 2) : 0
  }
  return {t:'turn', id:'0123456789abcdef0123456789abcdef', seat:1, pieces, long:false,
    round:1, exit_by:pieces===15?40:30, limit:150, think_ms:1000, board,
    legal: pieces===15 ? [['j4','j6'],['i5','i6']] : [['k3','k5'],['m4','l5']]}
}
async function demo() {
  const {choose} = require('./strategy')
  for (const pieces of [10, 15]) {
    const turn = opening(pieces)
    const budgetMs = budget(turn.think_ms)
    const choice = await choose(turn, {signal: AbortSignal.timeout(budgetMs), budgetMs})
    if (!Number.isInteger(choice) || !turn.legal[choice]) throw Error('Invalid choice')
    console.log(pieces, 'marbles:', turn.legal[choice].join(' → '))
  }
}
if (require.main === module) demo().catch(error => {
  console.error(error)
  process.exitCode = 1
})
module.exports = {opening}
