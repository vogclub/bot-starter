const test = require('node:test')
const assert = require('node:assert/strict')
const {spawnSync} = require('node:child_process')

const {practice, prepare} = require('./practice')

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

test('practice outlives the silence limit during a long search', {timeout: 5000}, async () => {
  const output = []
  await practice({
    subprotocol: 'test.bid.v1', describe: String,
    openings: () => [{t: 'turn', seat: 1, legal: [0], think_ms: 2000}],
    choose: () => new Promise(resolve => setTimeout(resolve, 900, 0))
  }, value => output.push(value), 300)
  assert.equal(output.length, 1)
})

test('an incomplete profile is rejected before any position runs', () => {
  const game = {subprotocol: 'test.bid.v1', choose: () => 0, describe: String,
    openings: () => [{t: 'turn'}]}
  assert.equal(prepare(game).length, 1)
  for (const bad of [{openings: () => []}, {openings: undefined}, {describe: undefined}]) {
    assert.throws(() => prepare({...game, ...bad}), /practice/)
  }
})

test('demo exits with an error when the profile has no positions', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const path = require.resolve('./game')
    require.cache[path] = {id: path, loaded: true,
      exports: {...require('./games/chinesecheckers'), openings: () => []}}
    process.argv[1] = require.resolve('./demo')
    require('node:module').runMain()
  `], {cwd: require('node:path').dirname(__dirname), timeout: 4000, encoding: 'utf8'})
  assert.ifError(child.error)
  assert.equal(child.status, 1, child.stderr)
  assert.match(child.stderr, /non-empty array/)
})
