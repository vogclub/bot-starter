const {createInterface} = require('node:readline')
const {connect, run} = require('./protocol/client')
const {evaluation} = require('./protocol/evaluation')
const {choose} = require('./games/chinesecheckers')

const {VOG_URL, VOG_TOKEN} = process.env
delete process.env.VOG_TOKEN
const lines = createInterface({input: process.stdin, terminal: false})
const stop = run(() => evaluation(connect(VOG_URL, VOG_TOKEN, {
  subprotocol: 'vog.cc.v2', choose
}), lines), {failed() { lines.close(); process.exitCode = 1 }})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  lines.close()
  stop()
})
