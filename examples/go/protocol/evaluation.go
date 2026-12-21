package protocol

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"slices"
	"sync/atomic"
	"time"

	"github.com/gorilla/websocket"
)

type console struct{ active atomic.Pointer[chan string] }

// Evaluate reads one JSON command per line, only during an authorized session.
// The caller owns the reader and can close it to interrupt a blocked scan.
func Evaluate[T Request](ctx context.Context, endpoint, token, subprotocol string, choose Strategy[T], input io.Reader) error {
	lines := new(console)
	go func() {
		scanner := bufio.NewScanner(input)
		for scanner.Scan() {
			if ctx.Err() != nil {
				return
			}
			dest := lines.active.Load()
			if dest == nil {
				log.Print("Not ready")
				continue
			}
			select {
			case *dest <- scanner.Text():
			default:
				log.Print("Command dropped: busy")
			}
		}
		if scanner.Err() != nil {
			log.Print("Console input stopped")
		}
	}()
	return run(ctx, endpoint, token, subprotocol, websocket.DefaultDialer, choose, time.Second, lines)
}

func command(line string) (map[string]any, error) {
	var q map[string]any
	invalid := errors.New("invalid evaluation command")
	if json.Unmarshal([]byte(line), &q) != nil {
		return nil, invalid
	}
	switch q["t"] {
	case "eval.status", "eval.catalog", "eval.results", "eval.start", "eval.pause", "eval.resume", "eval.cancel":
	default:
		return nil, invalid
	}
	if _, ok := q["rid"]; !ok {
		var id [16]byte
		if _, err := rand.Read(id[:]); err != nil {
			return nil, err
		}
		id[6] = id[6]&15 | 64
		id[8] = id[8]&63 | 128
		q["rid"] = fmt.Sprintf("%x-%x-%x-%x-%x", id[:4], id[4:6], id[6:8], id[8:10], id[10:])
	}
	if data, err := json.Marshal(q); err != nil || len(data) > 4096 {
		return nil, invalid
	}
	return q, nil
}

func sendCommand(c *websocket.Conn, line string) error {
	q, err := command(line)
	if err != nil {
		log.Print(err)
		return nil
	}
	log.Printf("Sending %s %q", q["t"], q["rid"])
	if err = c.SetWriteDeadline(time.Now().Add(3 * time.Second)); err != nil {
		return err
	}
	return c.WriteJSON(q)
}

func authorized(raw json.RawMessage) bool {
	var caps []string
	return json.Unmarshal(raw, &caps) == nil && slices.Contains(caps, "evaluation")
}
