package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gorilla/websocket"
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
	if budget(0) != 24500*time.Millisecond || budget(1000) != 800*time.Millisecond {
		t.Fatal("unexpected time budget")
	}
}

func TestRequireWSS(t *testing.T) {
	for _, s := range []string{"ws://localhost", "wss://user@localhost", "wss://localhost/?x", "wss://localhost/#x"} {
		if run(context.Background(), s, "test", nil, Choose, 0) == nil {
			t.Fatal(s)
		}
	}
}

func TestRecover(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	var attempts atomic.Int32
	cancelled := make(chan struct{})
	seen := make(chan string, 2)
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer test" {
			t.Error("missing authorization")
			http.Error(w, "", 401)
			return
		}
		n := attempts.Add(1)
		switch n {
		case 1:
			http.Error(w, "", 429)
			return
		case 2, 3:
		default:
			http.Error(w, "", 401)
			return
		}
		up := websocket.Upgrader{Subprotocols: []string{protocol}}
		c, err := up.Upgrade(w, r, nil)
		if err != nil {
			t.Error(err)
			return
		}
		defer c.Close()
		_ = c.SetReadDeadline(time.Now().Add(3 * time.Second))
		_ = c.WriteJSON(map[string]string{"t": "ready"})
		turn := opening(10)
		if n == 2 {
			turn.ThinkMS = 50
			_ = c.WriteJSON(turn)
			select {
			case <-ctx.Done():
				return
			case <-cancelled:
			}
			_ = c.WriteJSON(map[string]string{"t": "error", "code": "stale_turn"})
			_ = c.WriteJSON(map[string]string{"t": "future"})
		}
		turn.ThinkMS = 1000
		turn.ID = strings.Repeat(string(rune('a'+n)), 32)
		_ = c.WriteJSON(turn)
		var msg struct {
			T, ID  string
			Choice *int
		}
		if err := c.ReadJSON(&msg); err != nil {
			t.Error(err)
			return
		}
		if msg.ID != turn.ID || msg.T != "move" || msg.Choice == nil || *msg.Choice != 0 {
			t.Error("unexpected reply")
		}
		seen <- msg.ID
		// Abruptly close the socket to exercise reconnection.
	}))
	defer server.Close()
	dial := websocket.Dialer{TLSClientConfig: server.Client().Transport.(*http.Transport).TLSClientConfig}
	strategy := func(ctx context.Context, turn Turn) (int, error) {
		if turn.ThinkMS == 50 {
			<-ctx.Done()
			close(cancelled)
			return 1, nil
		}
		return 0, nil
	}
	err := run(ctx, "wss"+strings.TrimPrefix(server.URL, "https"), "test", &dial, strategy, time.Millisecond)
	if err == nil || !strings.Contains(err.Error(), "401") || attempts.Load() != 4 || len(seen) != 2 {
		t.Fatal(attempts.Load(), len(seen), err)
	}
}

func TestStrategyFailure(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		up := websocket.Upgrader{Subprotocols: []string{protocol}}
		c, err := up.Upgrade(w, r, nil)
		if err != nil {
			t.Error(err)
			return
		}
		defer c.Close()
		_ = c.WriteJSON(map[string]string{"t": "ready"})
		_ = c.WriteJSON(opening(10))
		_ = c.SetReadDeadline(time.Now().Add(2 * time.Second))
		_, _, _ = c.ReadMessage()
	}))
	defer server.Close()
	dial := websocket.Dialer{TLSClientConfig: server.Client().Transport.(*http.Transport).TLSClientConfig}
	err := run(ctx, "wss"+strings.TrimPrefix(server.URL, "https"), "test", &dial, func(context.Context, Turn) (int, error) {
		return 0, errors.New("example failure")
	}, time.Millisecond)
	if !errors.Is(err, errFatal) || !strings.Contains(err.Error(), "example failure") {
		t.Fatal(err)
	}
}
