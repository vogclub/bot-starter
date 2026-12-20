// Example: move a CPU-heavy search off the WebSocket event loop.
const {Worker, isMainThread, workerData, parentPort} = require('node:worker_threads')

if (!isMainThread) {
  const {choose} = require('./sample')
  parentPort.postMessage(choose(workerData.turn, {budgetMs: workerData.budgetMs}))
}

function choose(turn, {signal, budgetMs}) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker(__filename, {workerData: {turn, budgetMs}, env: {}})
    const abort = () => { reject(signal.reason); worker.terminate() }
    signal.addEventListener('abort', abort, {once: true})
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', code => {
      signal.removeEventListener('abort', abort)
      reject(Error('Worker exited before replying, code ' + code))
    })
  })
}
module.exports = {choose}
