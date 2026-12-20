const WebSocket = require('ws')
const {choose} = require('./strategy')

function connect(url, token, strategy = choose) {
  const endpoint = new URL(url)
  if (endpoint.protocol !== 'wss:' || endpoint.username || endpoint.password ||
      endpoint.search || endpoint.hash || !token) throw Error('Expected WSS URL and token')
  const ws = new WebSocket(endpoint, {
    headers: {Authorization: 'Bearer ' + token},
    handshakeTimeout: 10000, maxPayload: 512 * 1024, followRedirects: false
  })
  ws.on('message', data => {
    try {
      const msg = JSON.parse(data)
      if (msg.t === 'ready') return ws.emit('ready')
      if (msg.t !== 'turn' || !Array.isArray(msg.legal)) throw Error()
      const choice = strategy(msg)
      if (!Number.isInteger(choice) || !msg.legal[choice]) throw Error()
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({t: 'move', id: msg.id, choice}))
      }
    } catch {
      console.error('Unexpected turn or strategy failure')
      ws.close(1008)
    }
  })
  return ws
}

if (require.main === module) {
  const {VOG_URL, VOG_TOKEN} = process.env
  if (!VOG_URL || !VOG_TOKEN) throw Error('Set VOG_URL and VOG_TOKEN first')
  let delay = 1000, stop = false, current, timer
  function start() {
    current = connect(VOG_URL, VOG_TOKEN)
    current.on('ready', () => { delay = 1000; console.log('Ready') })
    current.on('unexpected-response', (req, res) => {
      console.error('Handshake refused:', res.statusCode)
      if ([401,403,404].includes(res.statusCode)) { stop = true; process.exitCode = 1 }
      res.resume()
      current.terminate()
    })
    current.on('error', () => console.error('Connection error'))
    current.on('close', () => {
      if (stop) return
      console.log('Disconnected. Retrying in', delay, 'ms')
      timer = setTimeout(start, delay)
      delay = Math.min(30000, delay * 2)
    })
  }
  process.on('SIGINT', () => { stop = true; clearTimeout(timer); current.close() })
  start()
}
module.exports = {connect}
