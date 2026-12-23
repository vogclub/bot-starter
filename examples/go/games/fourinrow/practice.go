package fourinrow

import (
	"context"
	"fmt"

	"github.com/vogclub/bot-starter/examples/go/protocol"
)

// Build synthetic turns by dropping alternating discs, starting with seat 1.
func opening(cols ...int) Turn {
	t := Turn{Preset: "single", Width: width, Height: height, Board: make([]int, width*height)}
	t.Header = protocol.Header{Type: "turn", ID: "0123456789abcdef0123456789abcdef", Seat: 1, ThinkMS: 1000}
	for _, col := range cols {
		row := landing(t.Board, col)
		t.Board[row*width+col] = t.Seat
		t.Seat = 3 - t.Seat
	}
	for col := range width {
		if landing(t.Board, col) >= 0 {
			t.Legal = append(t.Legal, col)
		}
	}
	return t
}

func Practice(ctx context.Context) error {
	for _, t := range []Turn{opening(), opening(0, 6, 1, 6, 2), opening(3, 0, 2, 0), opening(0, 0, 0, 0, 0, 0, 1, 5, 2, 6)} {
		work, cancel := context.WithTimeout(ctx, protocol.Budget(t.ThinkMS))
		i, err := Choose(work, t)
		cancel()
		if err != nil {
			return err
		}
		if i < 0 || i >= len(t.Legal) {
			return fmt.Errorf("invalid index %d", i)
		}
		fmt.Printf("Seat %d: choice %d → column %d\n", t.Seat, i, t.Legal[i])
	}
	return nil
}
