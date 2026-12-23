const test = require('node:test')
const assert = require('node:assert/strict')
const {practice} = require('../../protocol/practice')
const game = require('./index')
const {choose, landing} = require('./sample')
const {play} = require('./match')

for (const [name, moves, target] of [
  ['center', [], 3],
  ['seat two blocks', [0, 6, 1, 6, 2], 3],
  ['win before block', [0, 3, 0, 3, 0, 3], 0],
  ['full left column', [0, 0, 0, 0, 0, 0, 1, 5, 2, 6], 3],
  ['rising diagonal', [1, 2, 2, 3, 4, 3, 3, 4, 6, 4], 4],
  ['falling diagonal', [5, 4, 4, 3, 2, 3, 3, 2, 0, 2], 2]
]) test('Four in a Row: ' + name, () => {
  const t = game.openings()[0]
  for (const col of moves) {
    const i = t.board.findIndex((cell, i) => i % 7 === col && cell === 0)
    t.board[i] = t.seat
    t.seat = 3 - t.seat
  }
  t.legal = Object.freeze(t.legal.filter(c => !t.board[35 + c]).reverse())
  assert.equal(choose(t), t.legal.indexOf(target))
})

test('invalid and cancelled decisions', () => {
  const [t, , , full] = game.openings()
  assert.throws(() => choose({...full, legal: [0]}), /column/)
  assert.throws(() => choose({...t, preset: 'classic'}), /single/)
  assert.throws(() => choose(t, {signal: AbortSignal.abort()}), {name: 'AbortError'})
})

test('practice sends an index even after a column fills', async () => {
  const output = []
  await practice({...game, choose}, line => output.push(line))
  assert.equal(game.subprotocol, 'vog.fourinrow.v1')
  assert.deepEqual(output, ['Seat 1: choice 3 → column 3', 'Seat 2: choice 3 → column 3',
    'Seat 1: choice 3 → column 3',
    'Seat 1: choice 2 → column 3'])
})

test('column 4 in the third exercise wins against every reply', () => {
  const turn = game.openings()[2]
  const drop = (board, col, seat) => board.map((cell, i) =>
    i === landing(board, col) * 7 + col ? seat : cell)
  const fork = drop(turn.board, 4, 1)
  for (const reply of turn.legal) {
    const board = drop(fork, reply, 2)
    const col = turn.legal[choose({...turn, board})]
    const row = drop(board, col, 1).slice(0, 7)
    assert.ok([0, 1, 2, 3].some(c => row.slice(c, c + 4).every(cell => cell === 1)))
  }
})

test('a match applies the same choice check as the live client', async () => {
  for (const bad of ['0', -1, 7, 0.5, undefined]) {
    const player = {choose: () => bad}
    await assert.rejects(play([player, player], [3, 3], 100), RangeError)
  }
})
