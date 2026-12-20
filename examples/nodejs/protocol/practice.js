// The local server never reads a token, uses a random port and accepts one client.
const WebSocket = require('ws')
const {once} = require('node:events')
const {randomBytes} = require('node:crypto')
const {attach} = require('./session')

async function practice({subprotocol, choose, openings, describe}, log = console.log) {
  const server = new WebSocket.Server({host: '127.0.0.1', port: 0, maxPayload: 1024})
  await once(server, 'listening')
  const port = server.address().port
  const client = attach(new WebSocket('ws://127.0.0.1:' + port, subprotocol), choose)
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
        const turns = openings()
        function next() {
          const turn = turns.shift()
          if (!turn) return resolve()
          turn.id = randomBytes(16).toString('hex')
          peer.once('message', data => {
            try {
              const {t, id, choice} = JSON.parse(data)
              if (t !== 'move' || id !== turn.id || !Number.isInteger(choice) || choice < 0 || choice >= turn.legal.length) {
                return fail('Invalid practice response')
              }
              log(describe(turn, choice))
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

module.exports = {practice}
