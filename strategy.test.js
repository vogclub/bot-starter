const test = require('node:test')
const assert = require('node:assert/strict')
const {opening} = require('./demo')
const {choose} = require('./strategy')
const {connect} = require('./client')

for (const pieces of [10,15]) test('Opening with ' + pieces + ' marbles', () => {
  const turn = opening(pieces)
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
test('Reject insecure URLs before connecting', () => {
  assert.throws(()=>connect('ws://localhost','sample'))
  assert.throws(()=>connect('wss://localhost/?token=x','sample'))
})
