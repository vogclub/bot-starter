const test = require('node:test')
const assert = require('node:assert/strict')
const {EventEmitter} = require('node:events')
const WebSocket = require('ws')
const {evaluation, command} = require('./evaluation')
const {attach} = require('./session')

test('console needs permission, preserves rid and detaches on close', () => {
  const lines = new EventEmitter()
  const sent = []
  const open = capabilities => {
    const ws = Object.assign(new EventEmitter(), {
      readyState: WebSocket.OPEN,
      send: data => sent.push(JSON.parse(data))
    })
    evaluation(attach(ws, () => 0), lines, () => {})
    ws.emit('message', JSON.stringify({t: 'ready', capabilities}))
    return ws
  }
  open([]).emit('close')
  assert.deepEqual(sent, [])
  const ws = open(['evaluation'])
  assert.deepEqual(sent.map(q => q.t), ['eval.catalog', 'eval.status'])
  assert.match(sent[0].rid, /^[a-f0-9-]{36}$/)
  lines.emit('line', '{"t":"eval.pause","rid":"same"}')
  assert.equal(sent[2].rid, 'same')
  assert.throws(() => command('{"t":"move"}'))
  ws.emit('close')
  lines.emit('line', '{"t":"eval.cancel"}')
  assert.equal(sent.length, 3)
})
