const test = require('node:test')
const assert = require('node:assert/strict')
const {spawnSync} = require('node:child_process')

test('demo selects a single supported game and defaults to Chinese Checkers', () => {
  const demo = (...args) => spawnSync(process.execPath, ['demo.js', ...args],
    {cwd: __dirname, timeout: 4000, encoding: 'utf8'})
  const original = demo()
  assert.equal(original.status, 0, original.stderr)
  assert.match(original.stdout, /10 marbles/)
  assert.equal(demo('chinese').stdout, original.stdout)
  const four = demo('fourinrow')
  assert.equal(four.status, 0, four.stderr)
  assert.match(four.stdout, /column/)
  assert.equal(demo('other').status, 1)
  assert.equal(demo('chinese', 'fourinrow').status, 1)
})
