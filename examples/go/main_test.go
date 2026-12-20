package main

import (
	"context"
	"testing"
)

func TestPracticeSelection(t *testing.T) {
	for _, args := range [][]string{nil, {"chinese"}, {"fourinrow"}} {
		if err := run(context.Background(), true, args); err != nil {
			t.Errorf("%v: %v", args, err)
		}
	}
	for _, args := range [][]string{{"other"}, {"chinese", "fourinrow"}} {
		if err := run(context.Background(), true, args); err == nil {
			t.Errorf("accepted %v", args)
		}
	}
}
