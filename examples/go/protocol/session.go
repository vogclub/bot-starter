package protocol

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"regexp"
	"strings"
	"time"

	"github.com/gorilla/websocket"
)

// Header contains the shared fields of a turn.
type Header struct {
	Series  string `json:"series,omitempty"`
	Index   int    `json:"index,omitempty"`
	Type    string `json:"t"`
	ID      string `json:"id"`
	Seat    int    `json:"seat"`
	ThinkMS int    `json:"think_ms"`
}

// Turn is embedded in each game's position. Action is one legal choice.
type Turn[Action any] struct {
	Header
	Legal []Action `json:"legal"`
}

// Request lets the session read metadata without interpreting game actions.
type Request interface {
	metadata() (Header, int)
}

func (t Turn[A]) metadata() (Header, int) { return t.Header, len(t.Legal) }

type Strategy[T Request] func(context.Context, T) (int, error)
type decision struct {
	index int
	err   error
}

var errFatal = errors.New("client stopped")

// Budget reserves time for communication and scheduling.
func Budget(ms int) time.Duration {
	if ms <= 0 || ms > 25000 {
		ms = 25000
	}
	return time.Duration(ms-min(500, ms/5)) * time.Millisecond
}

// Only the reader touches read deadlines. It also processes control frames
// during a search, so a slow strategy cannot prevent automatic pongs.
func read(ctx context.Context, c *websocket.Conn, frames chan<- []byte, failed chan<- error) {
	c.SetReadLimit(512 * 1024)
	refresh := func() error { return c.SetReadDeadline(time.Now().Add(20 * time.Second)) }
	pong := c.PingHandler()
	c.SetPingHandler(func(data string) error {
		if err := refresh(); err != nil {
			return err
		}
		return pong(data)
	})
	if err := refresh(); err != nil {
		failed <- err
		return
	}
	for {
		_, f, err := c.ReadMessage()
		if err != nil {
			failed <- err
			return
		}
		select {
		case frames <- f:
		case <-ctx.Done():
			return
		}
	}
}

var requestID = regexp.MustCompile(`^[0-9a-f]{32}$`)

// Match the integer range that both clients can represent exactly.
const maxSafeInteger = 1<<53 - 1

// encoding/json otherwise maps absent and null integers to zero. Both zero
// seat and zero think_ms are valid when supplied explicitly.
func missingField(fields map[string]json.RawMessage) string {
	for _, key := range []string{"id", "seat", "think_ms", "legal"} {
		if len(fields[key]) == 0 || string(fields[key]) == "null" {
			return key
		}
	}
	return ""
}

// Buffered per-turn results let an obsolete search exit without affecting
// the next decision, even if it returns after cancellation.
func startSearch[T Request](ctx context.Context, turn T, ms int, choose Strategy[T]) (context.Context, context.CancelFunc, <-chan decision) {
	work, cancel := context.WithTimeout(ctx, Budget(ms))
	ch := make(chan decision, 1)
	go func() {
		i, err := choose(work, turn)
		ch <- decision{i, err}
	}()
	return work, cancel, ch
}

func session[T Request](parent context.Context, c *websocket.Conn, choose Strategy[T], control ...*console) (bool, error) {
	ctx, stop := context.WithCancel(parent)
	defer stop()
	frames := make(chan []byte)
	failed := make(chan error, 1)
	go read(ctx, c, frames, failed)
	ready := false
	var commands chan string
	var activeID string
	var count int
	var search context.Context
	var cancel context.CancelFunc
	var results <-chan decision
	var expired <-chan struct{}
	clear := func() {
		if cancel != nil {
			cancel()
		}
		results = nil
		expired = nil
	}
	defer clear()
	for {
		select {
		case <-ctx.Done():
			return ready, ctx.Err()
		case err := <-failed:
			return ready, err
		case line := <-commands:
			if err := sendCommand(c, line); err != nil {
				return ready, err
			}
		case raw := <-frames:
			// Future events may reuse game field names with unrelated types.
			var fields map[string]json.RawMessage
			var kind string
			if json.Unmarshal(raw, &fields) != nil || json.Unmarshal(fields["t"], &kind) != nil || kind == "" {
				return ready, fmt.Errorf("%w: invalid frame type", errFatal)
			}
			if ready && len(control) > 0 && strings.HasPrefix(kind, "eval.") {
				fmt.Println(string(raw))
				continue
			}
			switch kind {
			case "ready":
				ready = true
				log.Print("Ready")
				if len(control) > 0 && commands == nil {
					if !authorized(fields["capabilities"]) {
						log.Print("Evaluation unavailable. Ordinary play remains enabled.")
						continue
					}
					commands = make(chan string, 8)
					control[0].active.Store(&commands)
					defer control[0].active.Store(nil)
					for _, line := range []string{`{"t":"eval.catalog"}`, `{"t":"eval.status"}`} {
						if err := sendCommand(c, line); err != nil {
							return ready, err
						}
					}
				}
			case "error":
				var code string
				_ = json.Unmarshal(fields["code"], &code)
				log.Printf("Server: %q", code)
			case "turn":
				if !ready {
					return ready, fmt.Errorf("%w: turn before ready", errFatal)
				}
				if key := missingField(fields); key != "" {
					return ready, fmt.Errorf("%w: invalid turn: missing %s", errFatal, key)
				}
				// The decoder names the field that does not fit the game's type.
				var turn T
				if err := json.Unmarshal(raw, &turn); err != nil {
					return ready, fmt.Errorf("%w: invalid turn: %v", errFatal, err)
				}
				f, n := turn.metadata()
				if !requestID.MatchString(f.ID) || n == 0 || f.ThinkMS < 0 || int64(f.ThinkMS) > maxSafeInteger ||
					int64(f.Seat) < -maxSafeInteger || int64(f.Seat) > maxSafeInteger {
					return ready, fmt.Errorf("%w: invalid turn: check id, seat, think_ms and legal", errFatal)
				}
				clear()
				activeID, count = f.ID, n
				search, cancel, results = startSearch(ctx, turn, f.ThinkMS, choose)
				expired = search.Done()
			}
		case <-expired:
			log.Print("local_deadline")
			clear()
		case d := <-results:
			if search.Err() != nil {
				clear()
				continue
			}
			clear()
			if d.err != nil {
				return ready, fmt.Errorf("%w: strategy failed: %v", errFatal, d.err)
			}
			if d.index < 0 || d.index >= count {
				return ready, fmt.Errorf("%w: index outside legal list", errFatal)
			}
			if err := c.SetWriteDeadline(time.Now().Add(3 * time.Second)); err != nil {
				return ready, err
			}
			if err := c.WriteJSON(map[string]any{"t": "move", "id": activeID, "choice": d.index}); err != nil {
				return ready, err
			}
		}
	}
}
