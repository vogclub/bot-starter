// Package fourinrow implements the 7×6 single profile.
package fourinrow

import (
	"context"
	"errors"

	"github.com/vogclub/bot-starter/examples/go/protocol"
)

const (
	Subprotocol = "vog.fourinrow.v1"
	width       = 7
	height      = 6
)

type Turn struct {
	protocol.Turn[int]
	Preset string `json:"preset"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
	Board  []int  `json:"board"`
}

// Choose returns the index in Legal, even when columns are full or reordered.
func Choose(ctx context.Context, t Turn) (int, error) {
	if t.Preset != "single" || t.Width != width || t.Height != height || len(t.Board) != width*height ||
		(t.Seat != 1 && t.Seat != 2) || len(t.Legal) == 0 {
		return 0, errors.New("expected a 7x6 single turn")
	}
	best, score := -1, -1
	for i, col := range t.Legal {
		if err := ctx.Err(); err != nil {
			return 0, err
		}
		row := landing(t.Board, col)
		if row < 0 {
			return 0, errors.New("invalid legal column")
		}
		// Take a win, otherwise block a win, then prefer the center.
		rank := min(col, width-1-col)
		if wins(t.Board, row, col, t.Seat) {
			rank += 10
		} else if wins(t.Board, row, col, 3-t.Seat) {
			rank += 5
		}
		if rank > score {
			best, score = i, rank
		}
	}
	return best, nil
}

func landing(board []int, col int) int {
	if col >= 0 && col < width {
		for row := range height {
			if board[row*width+col] == 0 {
				return row
			}
		}
	}
	return -1
}

// Count through the hypothetical landing cell in both directions.
func wins(board []int, row, col, color int) bool {
	for _, axis := range [][2]int{{0, 1}, {1, 0}, {1, 1}, {1, -1}} {
		n := 1
		for _, sign := range []int{-1, 1} {
			dr, dc := sign*axis[0], sign*axis[1]
			for r, c := row+dr, col+dc; r >= 0 && r < height && c >= 0 && c < width && board[r*width+c] == color; r, c = r+dr, c+dc {
				n++
			}
		}
		if n >= 4 {
			return true
		}
	}
	return false
}
