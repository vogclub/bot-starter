package chinesecheckers

import "github.com/vogclub/bot-starter/examples/go/protocol"

const Subprotocol = "vog.cc.v1"

// Turn adds the board and rule settings to a request whose actions are paths.
type Turn struct {
	protocol.Turn[[]string]
	Pieces int            `json:"pieces"`
	Long   bool           `json:"long"`
	Round  int            `json:"round"`
	ExitBy int            `json:"exit_by"`
	Limit  int            `json:"limit"`
	Board  map[string]int `json:"board"`
}
