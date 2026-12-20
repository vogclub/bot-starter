// Edit this file. Return a legal index or a Promise of one.
// For CPU-heavy searches see worker.js and the README.
const {choose: example} = require('./sample')

function choose(turn, {signal, budgetMs} = {}) {
  return example(turn)
}

module.exports = {choose}
