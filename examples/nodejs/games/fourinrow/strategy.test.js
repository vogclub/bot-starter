const test = require('node:test')
const assert = require('node:assert/strict')
const {practice} = require('../../protocol/practice')
const game = require('./index')
const {choose} = require('./sample')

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
