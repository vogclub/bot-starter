const test = require('node:test')
const assert = require('node:assert/strict')
const {spawnSync} = require('node:child_process')

// A rejected promise alone does not prove the loopback listener was closed.
for (const [name, overrides] of [
  ['invalid subprotocol', "subprotocol: 'bad protocol'"],
  ['empty openings', 'openings: () => []'],
  ['throwing openings', "openings: () => { throw Error('fixture') }"]
]) test('practice rejects ' + name + ' and exits', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const game = {
      subprotocol: 'test.bid.v1', choose: () => 0, describe: String,
      openings: () => [{t: 'turn', seat: 1, legal: [0], think_ms: 0}],
      ${overrides}
    }
    require('./practice').practice(game).catch(() => {
      console.log('rejected')
      process.exitCode = 1
    })
  `], {cwd: __dirname, timeout: 4000, encoding: 'utf8'})
  assert.ifError(child.error)
  assert.equal(child.status, 1, child.stderr)
  assert.equal(child.stdout.trim(), 'rejected', child.stderr)
})
