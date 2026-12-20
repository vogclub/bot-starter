const WebSocket = require('ws')
const {attach} = require('./session')

function connect(url, token, {subprotocol, choose}) {
  let endpoint
  try { endpoint = new URL(url) } catch { throw Error('Invalid VOG_URL') }
  if (endpoint.protocol !== 'wss:' || endpoint.username || endpoint.password ||
      /[?#]/.test(endpoint.href) || !token || /\s/.test(token)) {
    throw Error('Expected an assigned WSS URL and a separate access token')
  }
  if (!subprotocol || typeof choose !== 'function') {
    throw Error('A game subprotocol and strategy are required')
  }
  const ws = new WebSocket(endpoint, subprotocol, {
    headers: {Authorization: 'Bearer ' + token},
    handshakeTimeout: 10000, maxPayload: 512 * 1024, followRedirects: false
  })
  return attach(ws, choose)
}

function run(open, {log = console.error, failed = () => { process.exitCode = 1 },
                    initialDelay = 1000} = {}) {
  let delay = initialDelay, stopped = false, current, timer
  function fail(message) {
    if (stopped) return
    stopped = true
    log(message)
    failed()
  }
  function start() {
    let ws
    try { current = ws = open() } catch (error) {
      fail(error.message)
      return
    }
    ws.on('ready', () => { delay = initialDelay; log('Ready') })
    ws.on('notice', code => log('Server:', code))
    ws.on('fatal', fail)
    ws.on('unexpected-response', (req, res) => {
      const status = res.statusCode
      const message = 'Handshake refused: ' + status
      if (status === 409 || status === 429 || status >= 500) log(message)
      else fail(message)
      res.resume()
      ws.terminate()
    })
    ws.on('error', error => {
      if (/subprotocol/i.test(error.message)) {
        fail('The server did not negotiate the requested game subprotocol')
      } else if (!stopped) log('Connection error', error.code || '')
    })
    ws.on('close', code => {
      if (stopped) return
      if ([1002, 1003, 1007, 1008, 1009].includes(code)) {
        fail('Protocol or policy violation. Close code ' + code)
        return
      }
      log('Disconnected. Retrying in', delay, 'ms')
      timer = setTimeout(start, delay)
      delay = Math.min(30000, delay * 2)
    })
  }
  start()
  return () => {
    stopped = true
    clearTimeout(timer)
    current?.close()
  }
}

module.exports = {connect, run}
