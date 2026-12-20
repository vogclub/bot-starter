package fourinrow

import (
	"context"
	"errors"
	"slices"
	"testing"
)

func TestChoices(t *testing.T) {
	for _, tc := range []struct {
		name  string
		moves []int
		want  int
	}{
		{"center", nil, 3},
		{"seat two blocks", []int{0, 6, 1, 6, 2}, 3},
		{"win before block", []int{0, 3, 0, 3, 0, 3}, 0},
		{"full left column", []int{0, 0, 0, 0, 0, 0, 1, 5, 2, 6}, 3},
		{"rising diagonal", []int{1, 2, 2, 3, 4, 3, 3, 4, 6, 4}, 4},
		{"falling diagonal", []int{5, 4, 4, 3, 2, 3, 3, 2, 0, 2}, 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			turn := opening(tc.moves...)
			slices.Reverse(turn.Legal)
			before := slices.Clone(turn.Legal)
			i, err := Choose(context.Background(), turn)
			if err != nil || i != slices.Index(before, tc.want) || !slices.Equal(turn.Legal, before) {
				t.Fatalf("index %d in %v: %v", i, before, err)
			}
		})
	}
}

func TestInvalidAndCancelled(t *testing.T) {
	turn := opening(0, 0, 0, 0, 0, 0)
	turn.Legal = []int{0}
	if _, err := Choose(context.Background(), turn); err == nil {
		t.Fatal("accepted full column")
	}
	turn = opening()
	turn.Preset = "classic"
	if _, err := Choose(context.Background(), turn); err == nil {
		t.Fatal("accepted match")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := Choose(ctx, opening()); !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
}
