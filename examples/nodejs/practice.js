// The local server never reads a token, uses a random port and accepts one client.
const WebSocket = require('ws')
const {once} = require('node:events')
const {randomBytes} = require('node:crypto')
const {opening} = require('./demo')
const {attach, protocol} = require('./session')

async function practice(strategy, log = console.log) {
  const server = new WebSocket.Server({host: '127.0.0.1', port: 0, maxPayload: 1024})
  await once(server, 'listening')
  const port = server.address().port
  const client = attach(new WebSocket('ws://127.0.0.1:' + port, protocol), strategy)
  try {
    await new Promise((resolve, reject) => {
      const fail = msg => reject(Error(msg))
      client.on('fatal', fail)
      client.on('notice', fail)
      client.on('error', reject)
      client.on('close', () => fail('Practice connection closed'))
      server.once('connection', peer => {
        peer.on('error', reject)
        peer.send(JSON.stringify({t: 'ready'}))
        const turns = [opening(10), opening(15)]
        function next() {
          const turn = turns.shift()
          if (!turn) return resolve()
          turn.id = randomBytes(16).toString('hex')
          peer.once('message', data => {
            try {
              const {t, id, choice} = JSON.parse(data)
              if (t !== 'move' || id !== turn.id || !Number.isInteger(choice) || !turn.legal[choice]) {
                return fail('Invalid practice response')
              }
              log(turn.pieces + ' marbles: ' + turn.legal[choice].join(' → '))
              next()
            } catch (error) { reject(error) }
          })
          peer.send(JSON.stringify(turn))
        }
        next()
      })
    })
  } finally {
    client.terminate()
    for (const peer of server.clients) peer.terminate()
    server.close()
  }
}

if (require.main === module) {
  practice(require('./strategy').choose).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
module.exports = {practice}
