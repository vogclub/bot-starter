const {connect, run} = require('./protocol/client')

if (require.main === module) {
  const {VOG_URL, VOG_TOKEN} = process.env
  delete process.env.VOG_TOKEN
  const log = (...args) => console.error(...args.map(arg =>
    VOG_TOKEN ? String(arg).replaceAll(VOG_TOKEN, '[redacted]') : arg))
  const game = require('./game')
  const stop = run(() => connect(VOG_URL, VOG_TOKEN, game), {log})
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
