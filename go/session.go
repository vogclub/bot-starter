package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/gorilla/websocket"
)

type Turn struct {
	Type    string         `json:"t"`
	ID      string         `json:"id"`
	Seat    int            `json:"seat"`
	Pieces  int            `json:"pieces"`
	Long    bool           `json:"long"`
	Round   int            `json:"round"`
	ExitBy  int            `json:"exit_by"`
	Limit   int            `json:"limit"`
	ThinkMS int            `json:"think_ms"`
	Board   map[string]int `json:"board"`
	Legal   [][]string     `json:"legal"`
	Code    string         `json:"code"`
}

type Strategy func(context.Context, Turn) (int, error)
type decision struct {
	index int
	err   error
}

var errFatal = errors.New("client stopped")

func budget(ms int) time.Duration {
	if ms <= 0 || ms > 25000 {
		ms = 25000
	}
	return time.Duration(ms-min(500, ms/5)) * time.Millisecond
}

// Only the reader touches read deadlines. It also processes control frames
// during a search, so a slow strategy cannot prevent automatic pongs.
func read(ctx context.Context, c *websocket.Conn, frames chan<- Turn, failed chan<- error) {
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
		var f Turn
		if err := c.ReadJSON(&f); err != nil {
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

// Buffered per-turn results let an obsolete search exit without affecting
// the next decision, even if it returns after cancellation.
func startSearch(ctx context.Context, turn Turn, choose Strategy) (context.Context, context.CancelFunc, <-chan decision) {
	work, cancel := context.WithTimeout(ctx, budget(turn.ThinkMS))
	ch := make(chan decision, 1)
	go func() {
		i, err := choose(work, turn)
		ch <- decision{i, err}
	}()
	return work, cancel, ch
}

func session(parent context.Context, c *websocket.Conn, choose Strategy) (bool, error) {
	ctx, stop := context.WithCancel(parent)
	defer stop()
	frames := make(chan Turn)
	failed := make(chan error, 1)
	go read(ctx, c, frames, failed)
	ready := false
	var active Turn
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
		case f := <-frames:
			switch f.Type {
			case "ready":
				ready = true
				log.Print("Ready")
			case "error":
				log.Printf("Server: %q", f.Code)
			case "turn":
				if !ready || len(f.ID) != 32 || len(f.Legal) == 0 || f.ThinkMS < 0 {
					return ready, fmt.Errorf("%w: invalid turn", errFatal)
				}
				clear()
				active = f
				search, cancel, results = startSearch(ctx, f, choose)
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
			if d.index < 0 || d.index >= len(active.Legal) {
				return ready, fmt.Errorf("%w: index outside legal list", errFatal)
			}
			if err := c.SetWriteDeadline(time.Now().Add(3 * time.Second)); err != nil {
				return ready, err
			}
			if err := c.WriteJSON(map[string]any{"t": "move", "id": active.ID, "choice": d.index}); err != nil {
				return ready, err
			}
		}
	}
}
