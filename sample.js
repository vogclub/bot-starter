// Return the zero-based index of one server-provided path.
// This deliberately small example favors advancing marbles far from the goal.
function choose({seat, pieces, legal, round, exit_by: exitBy}) {
  const sign = seat === 1 ? 1 : -1
  const inHome = hole => sign * (Number(hole.slice(1)) - 9) <= (pieces === 15 ? -4 : -5)
  // Prioritize clearing the camp during the final few rounds.
  const urgent = exitBy > 0 && round <= exitBy && exitBy - round < 5
  const distance = hole => {
    const q = hole.charCodeAt(0) - 105
    const r = Number(hole.slice(1)) - 9
    const sideways = Math.abs(q + r / 2)
    const remaining = 8 - sign * r
    const inside = remaining < (pieces === 15 ? 5 : 4)
    return inside ? remaining * 0.1 : remaining + 1 + sideways * 0.35
  }
  let best = -Infinity, index = -1
  legal.forEach((path, i) => {
    const from = path[0], to = path.at(-1)
    const exits = Number(inHome(from)) - Number(inHome(to))
    const gain = distance(from) ** 2 - distance(to) ** 2 + (urgent ? 1000 * exits : 0)
    if (gain > best) { best = gain; index = i }
  })
  if (index < 0) throw Error('No moves')
  return index
}
module.exports = {choose}
