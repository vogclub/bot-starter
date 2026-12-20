const test = require('node:test')
const assert = require('node:assert/strict')
const {once} = require('node:events')
const {setTimeout: wait} = require('node:timers/promises')
const WebSocket = require('ws')
const {attach, budget} = require('./session')
const {run} = require('./client')
const protocol = 'test.bid.v1'

// Synthetic auction with object actions and no board.
const turn = n => ({
  t: 'turn', id: String(n).padStart(32, '0'), think_ms: 1000,
  seat: 3, balance: 3, legal: [{amount: 5}, {amount: 2}]
})
const send = (ws, msg) => ws.send(JSON.stringify(msg))
const ready = {t: 'ready'}

async function fixture(t) {
  const server = new WebSocket.Server({host: '127.0.0.1', port: 0})
  await once(server, 'listening')
  const url = 'ws://127.0.0.1:' + server.address().port
  const dial = (strategy, timeout) => attach(new WebSocket(url, protocol), strategy, timeout)
  t.after(() => {
    for (const ws of server.clients) ws.terminate()
    server.close()
  })
  return {server, dial}
}

test('async decisions ignore obsolete work and tolerate error and future frames', {timeout: 4000}, async t => {
  const {server, dial} = await fixture(t)
  let release, signal
  const ws = dial(async (msg, options) => {
    if (msg.id === turn(1).id) {
      signal = options.signal
      return new Promise(resolve => { release = resolve })
    }
    assert.ok(signal.aborted)
    release(0)
    await wait(5)
    return msg.legal.findIndex(bid => bid.amount <= msg.balance)
  })
  const [peer] = await once(server, 'connection')
  assert.equal(peer.protocol, protocol)
  const notices = []
  ws.on('notice', code => notices.push(code))
  const answers = []
  peer.on('message', raw => answers.push(JSON.parse(raw)))
  send(peer, ready)
  send(peer, turn(1))
  send(peer, {t: 'future_feature', legal: true})
  send(peer, {t: 'error', code: 'stale_turn', id: turn(1).id})
  send(peer, turn(2))
  await once(peer, 'message')
  await wait(20)
  assert.deepEqual(answers, [{t: 'move', id: turn(2).id, choice: 1}])
  assert.deepEqual(notices, ['stale_turn'])
})

test('a missed local deadline cancels the strategy but leaves the socket open', {timeout: 4000}, async t => {
  const {server, dial} = await fixture(t)
  const ws = dial(async (msg, {signal}) => {
    if (msg.think_ms === 40) await once(signal, 'abort')
    return 0
  })
  const [peer] = await once(server, 'connection')
  send(peer, ready)
  send(peer, {...turn(1), think_ms: 40})
  const reply = once(peer, 'message')
  assert.deepEqual(await once(ws, 'notice'), ['local_deadline'])
  send(peer, turn(2))
  assert.equal(JSON.parse((await reply)[0]).id, turn(2).id)
  assert.equal(budget(0), 24500)
  assert.equal(budget(60000), 24500)
})

for (const [name, strategy, message] of [
  ['exception', async () => { throw Error('evaluation failed') }, /evaluation failed/],
  ['bad index', () => 99, /zero-based index/]
]) test(name + ' stops retries and prints the cause', {timeout: 4000}, async t => {
  const {server, dial} = await fixture(t)
  let starts = 0
  const output = []
  const done = Promise.withResolvers()
  const stop = run(() => { starts++; return dial(strategy) },
    {log: msg => output.push(msg), failed: done.resolve, initialDelay: 1})
  t.after(stop)
  const [peer] = await once(server, 'connection')
  send(peer, ready)
  send(peer, turn(1))
  await done.promise
  await once(peer, 'close')
  await wait(25)
  assert.match(output.join(' '), message)
  assert.equal(starts, 1)
})

test('a silent socket reconnects and cancels the previous search', {timeout: 5000}, async t => {
  const {server, dial} = await fixture(t)
  let signal
  const stop = run(() => dial(async (msg, opts) => {
    if (msg.id === turn(1).id) {
      signal = opts.signal
      await once(signal, 'abort')
    }
    return 0
  }, 250), {initialDelay: 5, log: () => {}})
  t.after(stop)
  const [first] = await once(server, 'connection')
  send(first, ready)
  send(first, turn(1))
  const [second] = await once(server, 'connection')
  assert.ok(signal.aborted)
  send(second, ready)
  send(second, turn(2))
  const [answer] = await once(second, 'message')
  assert.equal(JSON.parse(answer).id, turn(2).id)
})

test('handshake retries 409 and 429 but stops on 401', {timeout: 4000}, async t => {
  const {server, dial} = await fixture(t)
  const statuses = [409, 429, 401]
  server.options.verifyClient = (info, cb) => cb(false, statuses.shift())
  const done = Promise.withResolvers()
  const output = []
  const stop = run(() => dial(() => 0),
    {log: msg => output.push(msg), failed: done.resolve, initialDelay: 1})
  t.after(stop)
  await done.promise
  assert.deepEqual(output.filter(s => s.startsWith('Handshake')), [
    'Handshake refused: 409', 'Handshake refused: 429', 'Handshake refused: 401'
  ])
})

test('pings keep an idle client alive', {timeout: 3000}, async t => {
  const {server, dial} = await fixture(t)
  const client = dial(() => 0, 250)
  const [peer] = await once(server, 'connection')
  send(peer, ready)
  for (let n = 0; n < 4; n++) {
    await wait(80)
    peer.ping()
    await once(peer, 'pong')
  }
  assert.equal(client.readyState, WebSocket.OPEN)
})

test('reject insecure or credential-bearing URLs before connecting', () => {
  const {connect} = require('./client')
  for (const url of ['ws://localhost', 'wss://localhost/?token=x',
    'wss://user@localhost', 'wss://localhost/#token']) {
    assert.throws(() => connect(url, 'sample', {subprotocol: protocol, choose: () => 0}), /WSS URL/)
  }
})

test('practice supports a zero-valued action', {timeout: 3000}, async () => {
  const {practice} = require('./practice')
  const replies = []
  await practice({
    subprotocol: protocol,
    openings: () => [{...turn(1), legal: [0, 1]}],
    choose: () => 0,
    describe: (msg, i) => msg.legal[i]
  }, value => replies.push(value))
  assert.deepEqual(replies, [0])
})

test('malformed turns fail before strategy invocation', {timeout: 5000}, async t => {
  const {server, dial} = await fixture(t)
  for (const fields of [
    {id: 'z'.repeat(32)}, {id: 'A'.repeat(32)}, {id: [turn(1).id]},
    {think_ms: undefined}, {think_ms: null}, {think_ms: -1}, {think_ms: 0.5},
    {think_ms: 2 ** 53}, {seat: undefined}, {seat: null}, {seat: 1.5},
    {seat: 2 ** 53}, {id: undefined}, {legal: undefined}, {legal: []}
  ]) {
    let calls = 0
    const ws = dial(() => { calls++; return 0 })
    const [peer] = await once(server, 'connection')
    const replies = []
    peer.on('message', data => replies.push(data))
    const result = Promise.race([once(ws, 'fatal'), once(peer, 'message')])
    send(peer, ready)
    send(peer, {...turn(1), ...fields})
    await result
    const closed = once(peer, 'close')
    if (calls) ws.close()
    await closed
    assert.equal(calls, 0, JSON.stringify(fields))
    assert.deepEqual(replies, [])
  }
})

test('zero budget hint and seat zero survive unrelated frames', {timeout: 3000}, async t => {
  const {server, dial} = await fixture(t)
  dial(() => 0)
  const [peer] = await once(server, 'connection')
  send(peer, ready)
  send(peer, {t: 'future', legal: true, seat: 'observer'})
  send(peer, {...turn(1), seat: 0, think_ms: 0})
  assert.equal(JSON.parse((await once(peer, 'message'))[0]).id, turn(1).id)
})

test('turns received after a fatal error never reach the strategy', {timeout: 3000}, async t => {
  const {server, dial} = await fixture(t)
  let calls = 0
  dial(() => { calls++; return 0 })
  const [peer] = await once(server, 'connection')
  for (const frame of [ready, {...turn(1), legal: []}, turn(2)]) send(peer, frame)
  await once(peer, 'close')
  assert.equal(calls, 0)
})

test('stopping aborts the search before the peer confirms closure', {timeout: 3000}, async t => {
  const {server, dial} = await fixture(t)
  const started = Promise.withResolvers()
  const stop = run(() => dial((msg, {signal}) => {
    started.resolve(signal)
    return new Promise(() => {})
  }), {log: () => {}})
  t.after(stop)
  const [peer] = await once(server, 'connection')
  send(peer, ready)
  send(peer, turn(1))
  const signal = await started.promise
  stop()
  assert.ok(signal.aborted)
})
