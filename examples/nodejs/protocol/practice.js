// The local server never reads a token, uses a random port and accepts one client.
const WebSocket = require('ws')
const {once} = require('node:events')
const {randomBytes} = require('node:crypto')
const {attach} = require('./session')

async function practice({subprotocol, choose, openings, describe}, log = console.log) {
  if (typeof subprotocol !== 'string' || !subprotocol ||
      typeof choose !== 'function' || typeof describe !== 'function') {
    throw Error('Invalid practice profile')
  }
  const turns = openings()
  if (!Array.isArray(turns) || !turns.length || turns.some(turn => turn?.t !== 'turn')) {
    throw Error('Expected a non-empty array of practice turns')
  }
  const server = new WebSocket.Server({host: '127.0.0.1', port: 0, maxPayload: 1024})
  let client
  try {
    await once(server, 'listening')
    const port = server.address().port
    client = new WebSocket('ws://127.0.0.1:' + port, subprotocol)
    attach(client, choose)
    await new Promise((resolve, reject) => {
      const fail = msg => reject(Error(msg))
      client.on('fatal', fail)
      client.on('notice', fail)
      client.on('error', reject)
      client.on('close', () => fail('Practice connection closed'))
      server.once('connection', peer => {
        peer.on('error', reject)
        peer.send(JSON.stringify({t: 'ready'}))
        let index = 0
        function next() {
          if (index === turns.length) return resolve()
          const turn = {...turns[index++], id: randomBytes(16).toString('hex')}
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
        try { next() } catch (error) { reject(error) }
      })
    })
  } finally {
    client?.terminate()
    for (const peer of server.clients) peer.terminate()
    server.close()
  }
}

module.exports = {practice}
