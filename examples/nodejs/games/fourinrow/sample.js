const width = 7, height = 6

function landing(board, col) {
  if (Number.isInteger(col) && col >= 0 && col < width) {
    for (let row = 0; row < height; row++) {
      if (board[row * width + col] === 0) return row
    }
  }
  return -1
}

// Count through the hypothetical landing cell in both directions.
function wins(board, row, col, color) {
  for (const [dy, dx] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    let count = 1
    for (const sign of [-1, 1]) {
      const dr = sign * dy, dc = sign * dx
      for (let r = row + dr, c = col + dc;
        r >= 0 && r < height && c >= 0 && c < width && board[r * width + c] === color;
        r += dr, c += dc) count++
    }
    if (count >= 4) return true
  }
  return false
}

// Return the original index, even when columns are full or reordered.
function choose(turn, {signal} = {}) {
  const {seat, board, legal} = turn
  if (turn.preset !== 'single' || turn.width !== width || turn.height !== height ||
      !Array.isArray(board) || board.length !== width * height ||
      ![1, 2].includes(seat) || !Array.isArray(legal) || !legal.length) {
    throw Error('Expected a 7x6 single turn')
  }
  let best = -1, score = -1
  for (const [index, col] of legal.entries()) {
    signal?.throwIfAborted()
    const row = landing(board, col)
    if (row < 0) throw Error('Invalid legal column')
    // Take a win, otherwise block a win, then prefer the center.
    let rank = Math.min(col, width - 1 - col)
    if (wins(board, row, col, seat)) rank += 10
    else if (wins(board, row, col, 3 - seat)) rank += 5
    if (rank > score) { best = index; score = rank }
  }
  return best
}

module.exports = {choose, landing}
