// Return the zero-based index of one server-provided path.
// This deliberately small example favors advancing marbles far from the goal.
function choose({seat, pieces, legal}) {
  const distance = hole => {
    const q = hole.charCodeAt(0) - 105
    const r = Number(hole.slice(1)) - 9
    const sign = seat === 1 ? 1 : -1
    const sideways = Math.abs(q + r / 2)
    const remaining = 8 - sign * r
    const inside = remaining < (pieces === 15 ? 5 : 4)
    return inside ? remaining * 0.1 : remaining + 1 + sideways * 0.35
  }
  let best = -Infinity, index = -1
  legal.forEach((path, i) => {
    const gain = distance(path[0]) ** 2 - distance(path.at(-1)) ** 2
    if (gain > best) { best = gain; index = i }
  })
  if (index < 0) throw Error('No moves')
  return index
}
module.exports = {choose}
