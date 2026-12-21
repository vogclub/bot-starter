package protocol

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestConsole(t *testing.T) {
	q, err := command(`{"t":"eval.start"}`)
	if err != nil || len(q["rid"].(string)) != 36 {
		t.Fatal(q, err)
	}
	if _, err = command(`{"t":"move"}`); err == nil {
		t.Fatal("console should not send moves")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	control := new(console)
	done := make(chan bool, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		up := websocket.Upgrader{}
		peer, e := up.Upgrade(w, r, nil)
		if e != nil {
			t.Error(e)
			return
		}
		defer peer.Close()
		_ = peer.SetReadDeadline(time.Now().Add(2 * time.Second))
		_ = peer.WriteJSON(map[string]any{"t": "ready", "capabilities": []string{"evaluation"}})
		for _, want := range []string{"eval.catalog", "eval.status", "eval.pause", "move"} {
			if want == "eval.pause" {
				*control.active.Load() <- `{"t":"eval.pause","rid":"same"}`
			}
			if want == "move" {
				_ = peer.WriteJSON(map[string]string{"t": "eval.error", "code": "busy"})
				_ = peer.WriteJSON(offer())
			}
			var frame struct{ T, RID string }
			if e = peer.ReadJSON(&frame); e != nil || frame.T != want || (want == "eval.pause" && frame.RID != "same") {
				t.Errorf("want %s got %v %v", want, frame, e)
				return
			}
		}
		done <- true
	}))
	defer server.Close()
	c, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(server.URL, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	_, _ = session(ctx, c, func(context.Context, auction) (int, error) { return 0, nil }, control)
	select {
	case <-done:
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	if control.active.Load() != nil {
		t.Fatal("stale console")
	}
}
