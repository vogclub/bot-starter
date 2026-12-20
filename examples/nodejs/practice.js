const {practice} = require('./protocol/practice')
const game = require('./game')

if (require.main === module) {
  practice(game).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
