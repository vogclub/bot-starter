package chinesecheckers

import (
	"context"
	"errors"
	"strconv"
)

// Choose returns an index into turn.Legal. Replace the scoring here.
// Keep any search interruptible: a retry may supersede the turn.
func Choose(ctx context.Context, turn Turn) (int, error) {
	sign := 1
	if turn.Seat == 2 {
		sign = -1
	}
	edge := 5
	if turn.Pieces == 15 {
		edge = 4
	}
	progress := func(hole string) int {
		row, _ := strconv.Atoi(hole[1:])
		return sign * (row - 9)
	}
	best, score := -1, 0
	for i, path := range turn.Legal {
		if err := ctx.Err(); err != nil {
			return 0, err
		}
		if len(path) < 2 || len(path[0]) < 2 || len(path[len(path)-1]) < 2 {
			return 0, errors.New("invalid path")
		}
		from, to := progress(path[0]), progress(path[len(path)-1])
		// Favor progress by marbles that have the farthest to go.
		gain := (8-from)*(8-from) - (8-to)*(8-to)
		if turn.ExitBy > 0 && turn.Round <= turn.ExitBy && turn.ExitBy-turn.Round < 5 && from <= -edge && to > -edge {
			gain += 1000
		}
		if best < 0 || gain > score {
			best, score = i, gain
		}
	}
	if best < 0 {
		return 0, errors.New("empty legal list")
	}
	return best, nil
}
