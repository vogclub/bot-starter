package protocol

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

// Drive a single session so a reconnect cannot mask a dropped frame.
func exchange(t *testing.T, frames ...any) (int32, string, error) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	reply := make(chan string, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		up := websocket.Upgrader{}
		peer, err := up.Upgrade(w, r, nil)
		if err != nil {
			t.Error(err)
			return
		}
		defer peer.Close()
		_ = peer.SetReadDeadline(time.Now().Add(2 * time.Second))
		_ = peer.WriteJSON(map[string]string{"t": "ready"})
		for _, frame := range frames {
			_ = peer.WriteJSON(frame)
		}
		var move struct{ ID string }
		_ = peer.ReadJSON(&move)
		reply <- move.ID
	}))
	defer server.Close()
	c, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(server.URL, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	var calls atomic.Int32
	_, err = session(ctx, c, func(context.Context, auction) (int, error) { calls.Add(1); return 0, nil })
	c.Close()
	return calls.Load(), <-reply, err
}

func TestIgnoreUnrelatedFields(t *testing.T) {
	turn := offer()
	turn.ThinkMS = 0
	turn.Seat = 0
	calls, id, err := exchange(t,
		map[string]any{"t": "future", "legal": true, "seat": "observer"},
		map[string]any{"t": "error", "code": "stale_turn", "balance": "unknown"},
		turn)
	if calls != 1 || id != turn.ID {
		t.Fatalf("calls=%d reply=%q err=%v", calls, id, err)
	}
}

// A turn can carry extra fields that share names with other frame types.
func TestIgnoreExtraTurnField(t *testing.T) {
	frame := map[string]any{"t": "turn", "id": offer().ID, "seat": 3, "think_ms": 1000, "legal": []bid{{5}}, "code": 7}
	calls, id, err := exchange(t, frame)
	if calls != 1 || id != offer().ID {
		t.Fatalf("calls=%d reply=%q err=%v", calls, id, err)
	}
}

func TestInvalidTurnNamesField(t *testing.T) {
	for key, value := range map[string]any{"balance": []int{1}, "seat": nil} {
		frame := map[string]any{"t": "turn", "id": offer().ID, "seat": 3, "think_ms": 1000, "legal": []bid{{5}}}
		frame[key] = value
		_, _, err := exchange(t, frame)
		if !errors.Is(err, errFatal) || !strings.Contains(err.Error(), key) {
			t.Errorf("%s: %v", key, err)
		}
	}
}

func TestInvalidTurn(t *testing.T) {
	for name, bad := range map[string]struct {
		key   string
		value any
	}{
		"nonhex":          {"id", strings.Repeat("z", 32)},
		"uppercase":       {"id", strings.Repeat("A", 32)},
		"unsafe seat":     {"seat", int64(1) << 53},
		"missing id":      {"id", nil},
		"missing legal":   {"legal", nil},
		"array":           {"id", []string{offer().ID}},
		"missing time":    {"think_ms", nil},
		"null time":       {"think_ms", nil},
		"negative time":   {"think_ms", -1},
		"fractional time": {"think_ms", 0.5},
		"unsafe time":     {"think_ms", int64(1) << 53},
		"missing seat":    {"seat", nil},
		"null seat":       {"seat", nil},
		"fractional seat": {"seat", 1.5},
		"empty legal":     {"legal", []bid{}},
	} {
		t.Run(name, func(t *testing.T) {
			frame := map[string]any{"t": "turn", "id": offer().ID, "seat": 3, "think_ms": 1000, "legal": []bid{{5}}}
			if strings.HasPrefix(name, "missing") {
				delete(frame, bad.key)
			} else {
				frame[bad.key] = bad.value
			}
			calls, id, err := exchange(t, frame)
			if calls != 0 || id != "" || !errors.Is(err, errFatal) {
				t.Fatalf("calls=%d reply=%q err=%v", calls, id, err)
			}
		})
	}
}
