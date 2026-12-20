const test = require('node:test')
const assert = require('node:assert/strict')
const game = require('./index')
const {practice} = require('../../protocol/practice')
const {choose} = require('./sample')

for (const turn of game.openings()) test('Opening with ' + turn.pieces + ' marbles', () => {
  const {pieces} = turn
  assert.equal(game.subprotocol, 'vog.cc.v1')
  const cells = Object.values(turn.board)
  assert.equal(cells.length,121)
  for (const seat of [1,2]) assert.equal(cells.filter(n=>n===seat).length,pieces)
  for (const [a,b] of turn.legal) {
    assert.equal(turn.board[a],1)
    assert.equal(turn.board[b],0)
  }
  assert.equal(choose(turn),0)
})
test('Seat 2 advances downwards', () => {
  assert.equal(choose({seat:2,pieces:10,legal:[['i9','i10'],['i9','i8']]}),1)
})

test('late in the game clearing home takes priority for both seats', () => {
  const turns = [
    {seat: 1, pieces: 15, legal: [['i8','i12'],['i5','i6']]},
    {seat: 2, pieces: 10, legal: [['i10','i6'],['i14','i13']]}
  ]
  for (const turn of turns) {
    const deadline = turn.pieces === 15 ? 40 : 30
    assert.equal(choose({...turn, round: 5, exit_by: deadline}), 0)
    assert.equal(choose({...turn, round: deadline, exit_by: deadline}), 1)
  }
})

test('local practice works with worker decisions', {timeout: 5000}, async () => {
  const output = []
  await practice({...game, choose: require('./worker').choose}, line => output.push(line))
  assert.equal(output.length, 2)
})

test('practice reports a rejected strategy promise', {timeout: 3000}, async () => {
  await assert.rejects(practice({...game, choose: async () => { throw Error('search bug') }}), /search bug/)
})
