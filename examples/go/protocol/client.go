package protocol

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/gorilla/websocket"
)

// Run connects a game strategy to the assigned WSS endpoint until cancellation
// or a permanent error. The game selects its own WebSocket subprotocol.
func Run[T Request](ctx context.Context, endpoint, token, subprotocol string, choose Strategy[T]) error {
	return run(ctx, endpoint, token, subprotocol, websocket.DefaultDialer, choose, time.Second)
}

func run[T Request](ctx context.Context, endpoint, token, subprotocol string, dialer *websocket.Dialer, choose Strategy[T], initial time.Duration, control ...*console) error {
	if subprotocol == "" || choose == nil {
		return errors.New("a game subprotocol and strategy are required")
	}
	u, err := url.Parse(endpoint)
	if err != nil || u.Scheme != "wss" || u.Hostname() == "" || u.User != nil || strings.ContainsAny(endpoint, "?#") || token == "" || strings.ContainsAny(token, " \r\n\t") {
		return errors.New("set VOG_URL to the assigned WSS address and VOG_TOKEN to its separate token")
	}
	dial := *dialer
	dial.Subprotocols = []string{subprotocol}
	dial.HandshakeTimeout = 10 * time.Second
	delay := initial
	for ctx.Err() == nil {
		conn, resp, err := dial.DialContext(ctx, endpoint, http.Header{"Authorization": {"Bearer " + token}})
		if resp != nil && resp.Body != nil {
			resp.Body.Close()
		}
		if err != nil {
			if resp != nil {
				status := resp.StatusCode
				if status != 409 && status != 429 && status < 500 {
					return fmt.Errorf("handshake refused: HTTP %d", status)
				}
				log.Printf("HTTP %d", status)
			} else {
				log.Print("connection failed, check the network and certificate")
			}
		} else {
			if conn.Subprotocol() != subprotocol {
				conn.Close()
				return errors.New("server did not negotiate " + subprotocol)
			}
			ready, err := session(ctx, conn, choose, control...)
			conn.Close()
			if ctx.Err() != nil {
				return nil
			}
			if errors.Is(err, errFatal) || websocket.IsCloseError(err, 1002, 1003, 1007, 1008, 1009) {
				return err
			}
			if ready {
				delay = initial
			}
		}
		log.Printf("Disconnected. Retrying in %s", delay)
		select {
		case <-ctx.Done():
			return nil
		case <-time.After(delay):
		}
		delay = min(delay*2, 30*time.Second)
	}
	return nil
}
