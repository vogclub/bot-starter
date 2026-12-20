const {budget} = require('./protocol/session')
const {prepare} = require('./protocol/practice')
const game = require('./game')

async function demo() {
  const {choose, describe} = game
  for (const turn of prepare(game)) {
    const budgetMs = budget(turn.think_ms)
    const choice = await choose(turn, {signal: AbortSignal.timeout(budgetMs), budgetMs})
    if (!Number.isInteger(choice) || choice < 0 || choice >= turn.legal.length) throw Error('Invalid choice')
    console.log(describe(turn, choice))
  }
}
if (require.main === module) demo().catch(error => {
  console.error(error)
  process.exitCode = 1
})
