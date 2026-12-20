// Select an explicitly supported profile for live play, demo and practice.
const args = process.argv.slice(2)
if (args.length > 1) throw Error('Expected one game name')
switch (args[0] ?? 'chinese') {
  case 'chinese': module.exports = require('./games/chinesecheckers'); break
  case 'fourinrow': module.exports = require('./games/fourinrow'); break
  default: throw Error('Expected chinese or fourinrow')
}
