package chinesecheckers

import (
	"context"
	"encoding/json"
	"testing"
)

func TestOpening(t *testing.T) {
	for _, pieces := range []int{10, 15} {
		turn := opening(pieces)
		var counts [3]int
		for _, v := range turn.Board {
			counts[v]++
		}
		if len(turn.Board) != 121 || counts[1] != pieces || counts[2] != pieces {
			t.Fatal(counts)
		}
		i, err := Choose(context.Background(), turn)
		if err != nil || i < 0 || i >= len(turn.Legal) {
			t.Fatalf("choice %d: %v", i, err)
		}
	}
}

// Decode the flat wire format independently of the practice constructor.
func TestWireTurn(t *testing.T) {
	const raw = `{"t":"turn","id":"fb62b3d37f25420a8991a33569365d33","seat":1,
 "pieces":10,"long":false,"round":1,"exit_by":30,"limit":150,"think_ms":1000,
 "board":{"m1":1,"k3":1,"k4":1,"k5":0,"m4":1,"l5":0,"i9":0,"e17":2},
 "legal":[["k3","k5"],["m4","l5"]]}`
	var turn Turn
	if err := json.Unmarshal([]byte(raw), &turn); err != nil {
		t.Fatal(err)
	}
	if Subprotocol != "vog.cc.v1" || turn.Type != "turn" || len(turn.ID) != 32 || turn.Seat != 1 || turn.ThinkMS != 1000 ||
		turn.Pieces != 10 || turn.Round != 1 || turn.ExitBy != 30 || turn.Limit != 150 || turn.Board["k3"] != 1 ||
		len(turn.Legal) != 2 || len(turn.Legal[0]) != 2 || turn.Legal[0][1] != "k5" {
		t.Fatal(turn)
	}
}
