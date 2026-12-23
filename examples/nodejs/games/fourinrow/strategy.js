// Edit this file. Return a legal index or a Promise of one.
const {choose: example} = require('./sample')

function choose(turn, {signal, budgetMs} = {}) {
  return example(turn, {signal})
}

module.exports = {choose}
