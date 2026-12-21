const {randomUUID} = require('node:crypto')
const WebSocket = require('ws')

// Accept one command per line. Never replay input after a disconnect.
function command(line) {
  const frame = JSON.parse(line)
  if (!/^eval\.(catalog|status|results|start|pause|resume|cancel)$/.test(frame?.t)) {
    throw Error('Expected an eval command')
  }
  if (!Object.hasOwn(frame, 'rid')) frame.rid = randomUUID()
  if (Buffer.byteLength(JSON.stringify(frame)) > 4096) throw Error('Command too large')
  return frame
}

function evaluation(ws, lines, log = console.log) {
  function send(line) {
    if (ws.readyState !== WebSocket.OPEN) return
    try {
      const frame = command(line)
      log('Sending', frame.t, frame.rid)
      ws.send(JSON.stringify(frame))
    } catch {
      log('Invalid evaluation command')
    }
  }
  ws.once('ready', msg => {
    if (!Array.isArray(msg?.capabilities) || !msg.capabilities.includes('evaluation')) {
      log('Evaluation unavailable. Ordinary play remains enabled.')
      return
    }
    lines.on('line', send)
    send('{"t":"eval.catalog"}')
    send('{"t":"eval.status"}')
  })
  ws.on('evaluation', msg => log(JSON.stringify(msg)))
  ws.once('close', () => lines.off('line', send))
  return ws
}

module.exports = {command, evaluation}
