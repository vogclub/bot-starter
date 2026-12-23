const WebSocket = require('ws')

function budget(think) {
  const limit = think > 0 ? Math.min(think, 25000) : 25000
  return limit - Math.min(500, Math.floor(limit / 5))
}

// Reject anything the live client would refuse, including numeric strings.
function checkChoice(choice, count) {
  if (!Number.isInteger(choice) || choice < 0 || choice >= count) {
    throw new RangeError('Return a zero-based index into turn.legal')
  }
  return choice
}

// One decision at a time. A new turn invalidates even a still-running search.
function attach(ws, strategy, silenceMs = 20000) {
  let active, heartbeat, ready = false
  function cancel() {
    if (!active) return
    clearTimeout(active.timer)
    active.controller.abort()
    active = undefined
  }
  function refresh() {
    clearTimeout(heartbeat)
    heartbeat = setTimeout(() => {
      cancel()
      ws.emit('notice', 'ping_timeout')
      ws.terminate()
    }, silenceMs)
  }
  function fatal(error) {
    cancel()
    ws.emit('fatal', error)
    ws.close(1008)
  }

  // Cancel at once. A dead peer can delay the close event by many seconds.
  ws.stop = () => { cancel(); ws.close() }
  ws.on('open', refresh)
  ws.on('ping', refresh)
  ws.on('close', () => { clearTimeout(heartbeat); cancel() })
  ws.on('message', async data => {
    // Frames can still arrive while the socket is closing.
    if (ws.readyState !== WebSocket.OPEN) return
    let msg
    try { msg = JSON.parse(data) } catch { return fatal('Invalid JSON frame') }
    if (typeof msg?.t !== 'string') return fatal('Missing frame type')
    if (msg.t === 'ready') {
      ready = true
      ws.emit('ready', msg)
      return
    }
    if (msg.t === 'error') {
      ws.emit('notice', msg.code)
      return
    }
    if (ready && msg.t.startsWith('eval.')) ws.emit('evaluation', msg)
    if (msg.t !== 'turn') return
    if (!ready || typeof msg.id !== 'string' || !/^[0-9a-f]{32}$/.test(msg.id) ||
        !Number.isSafeInteger(msg.seat) ||
        !Array.isArray(msg.legal) || !msg.legal.length ||
        !Number.isSafeInteger(msg.think_ms) || msg.think_ms < 0) {
      return fatal('Invalid turn or missing ready frame')
    }
    cancel()
    const {id, think_ms: think} = msg
    const count = msg.legal.length
    const controller = new AbortController()
    const ms = budget(think)
    const deadline = performance.now() + ms
    function expired() {
      cancel()
      ws.emit('notice', 'local_deadline')
    }
    active = {controller, timer: setTimeout(expired, ms)}
    try {
      const choice = await strategy(msg, {signal: controller.signal, budgetMs: ms})
      if (controller.signal.aborted || ws.readyState !== WebSocket.OPEN) return
      if (performance.now() >= deadline) return expired()
      checkChoice(choice, count)
      clearTimeout(active.timer)
      active = undefined
      ws.send(JSON.stringify({t: 'move', id, choice}))
    } catch (error) {
      if (!controller.signal.aborted) fatal('Strategy failed: ' + (error?.stack || String(error)))
    }
  })
  return ws
}
module.exports = {attach, budget, checkChoice}
