package chinesecheckers

import (
	"context"
	"fmt"
	"strings"

	"github.com/vogclub/bot-starter/examples/go/protocol"
)

// Two synthetic openings with a subset of the legal paths.
func opening(pieces int) Turn {
	t := Turn{
		Turn: protocol.Turn[[]string]{
			Header: protocol.Header{Type: "turn", ID: strings.Repeat("a", 32), Seat: 1, ThinkMS: 1000},
			Legal:  [][]string{{"k3", "k5"}, {"m4", "l5"}},
		},
		Pieces: pieces, Round: 1, ExitBy: 30, Limit: 150, Board: map[string]int{},
	}
	if pieces == 15 {
		t.ExitBy = 40
		t.Legal = [][]string{{"j4", "j6"}, {"i5", "i6"}}
	}
	for r := -8; r <= 8; r++ {
		for q := -8; q <= 8; q++ {
			lo, hi := min(r, q, -q-r), max(r, q, -q-r)
			if lo < -4 && hi > 4 {
				continue
			}
			seat := 0
			if r < -4 || r > 4 || pieces == 15 && (r == -4 || r == 4) && lo >= -4 && hi <= 4 {
				seat = 1
				if r > 0 {
					seat = 2
				}
			}
			t.Board[fmt.Sprintf("%c%d", 'i'+q, 9+r)] = seat
		}
	}
	return t
}

func Practice(ctx context.Context) error {
	for _, n := range []int{10, 15} {
		turn := opening(n)
		work, cancel := context.WithTimeout(ctx, protocol.Budget(turn.ThinkMS))
		i, err := Choose(work, turn)
		cancel()
		if err != nil {
			return err
		}
		if i < 0 || i >= len(turn.Legal) {
			return fmt.Errorf("invalid index %d", i)
		}
		fmt.Printf("%d marbles: %s\n", n, strings.Join(turn.Legal[i], " → "))
	}
	return nil
}
